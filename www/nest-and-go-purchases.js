/*
 * Nest & Go Purchases: Centralized purchase service and entitlement management.
 *
 * This module provides a unified `window.NestGoPurchases` API for:
 * - Checking user entitlements (individual plans or Everything Forever)
 * - Determining eligibility for Everything Forever Upgrade
 * - Initiating purchases (native plugin or browser prototype)
 * - Restoring purchases
 * - Detecting production vs. prototype environment
 *
 * Commercial rules:
 * - Three individual non-consumable plan unlocks @ $2.99 each
 * - Everything Forever @ $5.99 (grants access to all plans)
 * - Everything Forever Upgrade @ $2.99 (shown only to individual-plan owners)
 * - Both Everything Forever products grant identical access
 * - Everything Forever owners never see purchase prompts or upgrades
 * - Individual plan owners retain access to their plan after upgrading
 *
 * Data safety:
 * - Browser prototype uses localStorage (entitlements prefixed 'development-prototype-')
 * - Production iOS: native plugin provides entitlements; localStorage NEVER used for purchases
 * - If native plugin unavailable in production: show safe error, never fall back to localStorage
 * - All entitlements automatically preserved by Erase All Data via isProtectedKey()
 */
(() => {
	'use strict';

	// Product identifiers and pricing (browser prototype only; native plugin fetches real App Store prices)
	const PRODUCTS = {
		'moving-house': { name: 'Moving House', price: '$2.99', type: 'plan' },
		'bringing-home-a-dog': { name: 'Bringing Home a Dog', price: '$2.99', type: 'plan' },
		'downsizing': { name: 'Downsizing & Decluttering', price: '$2.99', type: 'plan' },
		'everything-forever': { name: 'Everything Forever', price: '$5.99', type: 'full' },
		'everything-forever-upgrade': { name: 'Everything Forever Upgrade', price: '$2.99', type: 'upgrade' }
	};

	// Map plan page identifiers to purchase SKUs
	const PLAN_TO_SKU = {
		'moving-house': 'moving-house',
		'bringing-home-a-dog': 'bringing-home-a-dog',
		'downsizing-decluttering': 'downsizing'
	};

	// Development prototype localStorage keys (used ONLY in browser, never in native production)
	const PROTOTYPE_KEYS = {
		'moving-house': 'development-prototype-moving-house-entitlement',
		'bringing-home-a-dog': 'development-prototype-bringing-home-a-dog-entitlement',
		'downsizing': 'development-prototype-downsizing-decluttering-entitlement',
		'everything-forever': 'development-prototype-everything-forever-entitlement'
	};

	// Detect if running in native iOS production or browser prototype
	const isProd = (() => {
		// In production iOS, Capacitor provides access to plugins
		// Check if Capacitor is available AND this is a native build (not web)
		if (typeof window === 'undefined') return true; // Fallback to safe mode
		return !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios');
	})();

	// In native production, the StoreKit plugin will set this
	let nativeEntitlements = {};
	let nativeProductList = {};

	/**
	 * Get all current entitlements (SKU → true/false)
	 * Browser: reads from localStorage
	 * Native: provided by StoreKit plugin
	 */
	const getEntitlements = () => {
		if (isProd) {
			// Production: return only native entitlements (never read localStorage)
			return { ...nativeEntitlements };
		}
		// Browser prototype: read from localStorage
		const entitlements = {};
		Object.entries(PROTOTYPE_KEYS).forEach(([sku, key]) => {
			entitlements[sku] = localStorage.getItem(key) === 'true';
		});
		return entitlements;
	};

	/**
	 * Check if user has access to a specific plan or feature
	 * Returns true if user owns the specific plan OR Everything Forever
	 */
	const hasEntitlement = (sku) => {
		const entitlements = getEntitlements();
		if (!entitlements.hasOwnProperty(sku)) return false;
		return entitlements[sku] || entitlements['everything-forever'] || false;
	};

	/**
	 * Check if user has Everything Forever
	 */
	const hasEverythingForever = () => {
		const entitlements = getEntitlements();
		return entitlements['everything-forever'] || false;
	};

	/**
	 * Get list of purchased individual plans (excludes Everything Forever)
	 */
	const getOwnedPlans = () => {
		const entitlements = getEntitlements();
		return Object.keys(PROTOTYPE_KEYS)
			.filter(sku => sku !== 'everything-forever' && entitlements[sku])
			.map(sku => PLAN_TO_SKU[sku === 'downsizing' ? 'downsizing-decluttering' : sku] || sku);
	};

	/**
	 * Check if user is eligible to see Everything Forever Upgrade option
	 * Eligible if: owns at least one individual plan AND does NOT own Everything Forever
	 */
	const isUpgradeEligible = () => {
		if (hasEverythingForever()) return false; // Already have full access
		const ownedPlans = getOwnedPlans();
		return ownedPlans.length > 0;
	};

	/**
	 * Get purchase options for a given plan
	 * - User with no purchases: show individual plan + Everything Forever
	 * - User with individual plans: show Everything Forever Upgrade (or Nothing if already has this plan)
	 * - User with Everything Forever: show nothing (no prompt)
	 */
	const getPurchaseOptions = (planSku) => {
		if (hasEverythingForever()) {
			return []; // No purchase options
		}
		if (hasEntitlement(planSku)) {
			return []; // Already owns this plan
		}
		// User needs access to this plan
		if (isUpgradeEligible()) {
			// Owned another plan: offer ONLY the discounted upgrade
			return [
				{
					sku: 'everything-forever-upgrade',
					label: 'Upgrade to Everything Forever',
					price: PRODUCTS['everything-forever-upgrade'].price,
					badge: 'Best value'
				}
			];
		} else {
			// No previous purchases: offer individual plan + full Everything Forever
			return [
				{
					sku: planSku,
					label: `Unlock ${PRODUCTS[planSku].name}`,
					price: PRODUCTS[planSku].price,
					badge: null
				},
				{
					sku: 'everything-forever',
					label: `Unlock ${PRODUCTS['everything-forever'].name}`,
					price: PRODUCTS['everything-forever'].price,
					badge: 'Best value'
				}
			];
		}
	};

	/**
	 * Check if Settings should show upgrade option
	 * Show only to individual-plan owners who don't have Everything Forever
	 */
	const showUpgradeInSettings = () => {
		return isUpgradeEligible();
	};

	/**
	 * Initiate a purchase
	 * Browser: immediately sets localStorage; calls onSuccess
	 * Native: delegates to plugin via Capacitor
	 */
	const purchase = async (sku) => {
		if (!PRODUCTS[sku]) {
			throw new Error(`Unknown product: ${sku}`);
		}

		if (isProd) {
			// Production iOS: must use native plugin
			if (!window.Capacitor || !window.Capacitor.Plugins || !window.Capacitor.Plugins.NestGoStoreKitPlugin) {
				throw new Error(
					'App Store purchases are temporarily unavailable. Please try again later or restart the app.'
				);
			}
			try {
				const result = await window.Capacitor.Plugins.NestGoStoreKitPlugin.purchase({ sku });
				if (result.success) {
					// Update native entitlements (plugin will also call setEntitlement)
					nativeEntitlements[sku] = true;
					// Also set Everything Forever for upgrade/full purchases
					if (sku === 'everything-forever' || sku === 'everything-forever-upgrade') {
						nativeEntitlements['everything-forever'] = true;
					}
					return { success: true, sku };
				}
				throw new Error(result.error || 'Purchase failed');
			} catch (error) {
				throw new Error(`App Store purchase error: ${error.message}`);
			}
		}

		// Browser prototype: set localStorage directly
		localStorage.setItem(PROTOTYPE_KEYS[sku], 'true');
		// Also set Everything Forever for upgrade/full purchases
		if (sku === 'everything-forever' || sku === 'everything-forever-upgrade') {
			localStorage.setItem(PROTOTYPE_KEYS['everything-forever'], 'true');
		}
		return { success: true, sku };
	};

	/**
	 * Restore purchases from App Store
	 * Browser: show placeholder message
	 * Native: delegates to plugin
	 */
	const restorePurchases = async () => {
		if (isProd) {
			// Production iOS
			if (!window.Capacitor || !window.Capacitor.Plugins || !window.Capacitor.Plugins.NestGoStoreKitPlugin) {
				throw new Error(
					'App Store restore is temporarily unavailable. Please try again later or restart the app.'
				);
			}
			try {
				const result = await window.Capacitor.Plugins.NestGoStoreKitPlugin.restorePurchases();
				if (result.success) {
					// Update native entitlements from plugin response
					nativeEntitlements = result.entitlements || {};
					return result;
				}
				throw new Error(result.error || 'Restore failed');
			} catch (error) {
				throw new Error(`App Store restore error: ${error.message}`);
			}
		}

		// Browser prototype: show message
		return {
			success: true,
			message: 'Restore Purchases will connect to the App Store in the native version of Nest & Go. Nothing has been changed.',
			isDevelopmentOnly: true
		};
	};

	/**
	 * Called by native plugin to update entitlements
	 * Browser prototype: ignored (uses localStorage)
	 * Native: updates nativeEntitlements
	 */
	const setEntitlement = (sku, owned) => {
		if (isProd) {
			nativeEntitlements[sku] = owned;
		}
		// Browser prototype: does nothing (entitlements come from localStorage)
	};

	/**
	 * Called by native plugin to update product list
	 * Browser prototype: ignored (uses hardcoded prices)
	 * Native: updates nativeProductList
	 */
	const setProductList = (products) => {
		if (isProd) {
			nativeProductList = products || {};
		}
		// Browser prototype: does nothing (uses hardcoded prices)
	};

	/**
	 * Get product information
	 * Browser: returns hardcoded prices
	 * Native: returns App Store prices from plugin
	 */
	const getProduct = (sku) => {
		if (isProd && nativeProductList[sku]) {
			return nativeProductList[sku];
		}
		return PRODUCTS[sku] || null;
	};

	/**
	 * Check if native plugin is available (for testing purposes)
	 */
	const isNativePluginAvailable = () => {
		if (!isProd) return false;
		return !!(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NestGoStoreKitPlugin);
	};

	// Export public API
	window.NestGoPurchases = {
		// Environment detection
		isProd,
		isNativePluginAvailable,

		// Entitlement queries
		getEntitlements,
		hasEntitlement,
		hasEverythingForever,
		getOwnedPlans,
		isUpgradeEligible,
		showUpgradeInSettings,

		// Purchase operations
		getPurchaseOptions,
		purchase,
		restorePurchases,

		// Plugin integration
		setEntitlement,
		setProductList,
		getProduct,

		// Product info (mostly for testing)
		PRODUCTS,
		PLAN_TO_SKU
	};
})();
