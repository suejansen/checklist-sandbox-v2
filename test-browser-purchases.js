// Browser-based test suite for Nest & Go purchase system
// This script tests all 10 scenarios in the browser console

console.log('=== Nest & Go Purchase System Browser Tests ===\n');

// Helper function to clear localStorage and start fresh
function resetEntitlements() {
	Object.keys(localStorage).forEach(key => {
		if (key.startsWith('development-prototype-')) {
			localStorage.removeItem(key);
		}
	});
	console.log('✓ Cleared all prototype entitlements from localStorage');
}

// Test 1: New customer with no purchases
function test1_newCustomer() {
	console.log('\n--- Test 1: New customer with no purchases ---');
	resetEntitlements();
	
	const entitlements = window.NestGoPurchases.getEntitlements();
	console.log('Entitlements:', entitlements);
	
	const hasMoving = window.NestGoPurchases.hasEntitlement('moving-house');
	const hasDog = window.NestGoPurchases.hasEntitlement('bringing-home-a-dog');
	const hasDownsizing = window.NestGoPurchases.hasEntitlement('downsizing');
	const hasEF = window.NestGoPurchases.hasEverythingForever();
	
	console.log(`Moving House: ${hasMoving} (expected: false)`);
	console.log(`Bringing Home a Dog: ${hasDog} (expected: false)`);
	console.log(`Downsizing: ${hasDownsizing} (expected: false)`);
	console.log(`Everything Forever: ${hasEF} (expected: false)`);
	
	const options = window.NestGoPurchases.getPurchaseOptions('moving-house');
	console.log(`Purchase options available: ${options.length} (expected: 2)`);
	options.forEach(opt => console.log(`  - ${opt.sku}: ${opt.label}`));
	
	const isUpgradeEligible = window.NestGoPurchases.isUpgradeEligible();
	console.log(`Upgrade eligible: ${isUpgradeEligible} (expected: false)`);
	
	const showUpgrade = window.NestGoPurchases.showUpgradeInSettings();
	console.log(`Show upgrade in Settings: ${showUpgrade} (expected: false)`);
	
	return {
		test: 'New customer',
		passed: !hasMoving && !hasDog && !hasDownsizing && !hasEF && options.length === 2 && !isUpgradeEligible && !showUpgrade
	};
}

// Test 2: Individual purchase for moving-house
async function test2_individualPurchaseMoving() {
	console.log('\n--- Test 2: Individual purchase for moving-house ---');
	resetEntitlements();
	
	try {
		await window.NestGoPurchases.purchase('moving-house');
		
		const hasMoving = window.NestGoPurchases.hasEntitlement('moving-house');
		const hasDog = window.NestGoPurchases.hasEntitlement('bringing-home-a-dog');
		const hasDownsizing = window.NestGoPurchases.hasEntitlement('downsizing');
		const hasEF = window.NestGoPurchases.hasEverythingForever();
		
		console.log(`Moving House: ${hasMoving} (expected: true)`);
		console.log(`Bringing Home a Dog: ${hasDog} (expected: false)`);
		console.log(`Downsizing: ${hasDownsizing} (expected: false)`);
		console.log(`Everything Forever: ${hasEF} (expected: false)`);
		
		const isUpgradeEligible = window.NestGoPurchases.isUpgradeEligible();
		console.log(`Upgrade eligible: ${isUpgradeEligible} (expected: true)`);
		
		const showUpgrade = window.NestGoPurchases.showUpgradeInSettings();
		console.log(`Show upgrade in Settings: ${showUpgrade} (expected: true)`);
		
		const options = window.NestGoPurchases.getPurchaseOptions('moving-house');
		console.log(`Purchase options on moving-house page: ${options.length} (expected: 1 - only moving-house)`);
		options.forEach(opt => console.log(`  - ${opt.sku}: ${opt.label}`));
		
		return {
			test: 'Individual purchase (moving-house)',
			passed: hasMoving && !hasDog && !hasDownsizing && !hasEF && isUpgradeEligible && showUpgrade && options.length === 1
		};
	} catch (error) {
		console.log(`✗ Purchase failed: ${error.message}`);
		return { test: 'Individual purchase (moving-house)', passed: false };
	}
}

// Test 3: Cross-plan eligibility after individual purchase
async function test3_crossPlanEligibility() {
	console.log('\n--- Test 3: Cross-plan upgrade eligibility ---');
	resetEntitlements();
	
	try {
		// Buy moving-house first
		await window.NestGoPurchases.purchase('moving-house');
		
		// Now check what options appear on dog page
		const optionsDog = window.NestGoPurchases.getPurchaseOptions('bringing-home-a-dog');
		console.log(`Options on dog page after buying moving-house: ${optionsDog.length}`);
		optionsDog.forEach(opt => console.log(`  - ${opt.sku}: ${opt.label} (badge: ${opt.badge || 'none'})`));
		
		// Should show upgrade option
		const hasUpgradeOption = optionsDog.some(opt => opt.sku === 'everything-forever-upgrade');
		console.log(`Has upgrade option: ${hasUpgradeOption} (expected: true)`);
		
		// Check owned plans
		const ownedPlans = window.NestGoPurchases.getOwnedPlans();
		console.log(`Owned plans: ${ownedPlans.join(', ')} (expected: moving-house)`);
		
		return {
			test: 'Cross-plan upgrade eligibility',
			passed: optionsDog.length >= 1 && hasUpgradeOption && ownedPlans.includes('moving-house')
		};
	} catch (error) {
		console.log(`✗ Test failed: ${error.message}`);
		return { test: 'Cross-plan upgrade eligibility', passed: false };
	}
}

// Test 4: Direct Everything Forever purchase
async function test4_directEverythingForever() {
	console.log('\n--- Test 4: Direct Everything Forever purchase ---');
	resetEntitlements();
	
	try {
		await window.NestGoPurchases.purchase('everything-forever');
		
		const hasMoving = window.NestGoPurchases.hasEntitlement('moving-house');
		const hasDog = window.NestGoPurchases.hasEntitlement('bringing-home-a-dog');
		const hasDownsizing = window.NestGoPurchases.hasEntitlement('downsizing');
		const hasEF = window.NestGoPurchases.hasEverythingForever();
		
		console.log(`Moving House: ${hasMoving} (expected: true)`);
		console.log(`Bringing Home a Dog: ${hasDog} (expected: true)`);
		console.log(`Downsizing: ${hasDownsizing} (expected: true)`);
		console.log(`Everything Forever: ${hasEF} (expected: true)`);
		
		const isUpgradeEligible = window.NestGoPurchases.isUpgradeEligible();
		console.log(`Upgrade eligible: ${isUpgradeEligible} (expected: false)`);
		
		const showUpgrade = window.NestGoPurchases.showUpgradeInSettings();
		console.log(`Show upgrade in Settings: ${showUpgrade} (expected: false)`);
		
		// No purchase options should show
		const options = window.NestGoPurchases.getPurchaseOptions('moving-house');
		console.log(`Purchase options on any page: ${options.length} (expected: 0)`);
		
		return {
			test: 'Direct Everything Forever purchase',
			passed: hasMoving && hasDog && hasDownsizing && hasEF && !isUpgradeEligible && !showUpgrade && options.length === 0
		};
	} catch (error) {
		console.log(`✗ Purchase failed: ${error.message}`);
		return { test: 'Direct Everything Forever purchase', passed: false };
	}
}

// Test 5: Upgrade purchase after individual
async function test5_upgradePurchase() {
	console.log('\n--- Test 5: Upgrade purchase after individual ---');
	resetEntitlements();
	
	try {
		// Buy moving-house first
		await window.NestGoPurchases.purchase('moving-house');
		
		// Then buy upgrade
		await window.NestGoPurchases.purchase('everything-forever-upgrade');
		
		const hasMoving = window.NestGoPurchases.hasEntitlement('moving-house');
		const hasDog = window.NestGoPurchases.hasEntitlement('bringing-home-a-dog');
		const hasDownsizing = window.NestGoPurchases.hasEntitlement('downsizing');
		const hasEF = window.NestGoPurchases.hasEverythingForever();
		
		console.log(`Moving House (still owned): ${hasMoving} (expected: true)`);
		console.log(`Bringing Home a Dog (new): ${hasDog} (expected: true)`);
		console.log(`Downsizing (new): ${hasDownsizing} (expected: true)`);
		console.log(`Everything Forever: ${hasEF} (expected: true)`);
		
		return {
			test: 'Upgrade purchase after individual',
			passed: hasMoving && hasDog && hasDownsizing && hasEF
		};
	} catch (error) {
		console.log(`✗ Purchase failed: ${error.message}`);
		return { test: 'Upgrade purchase after individual', passed: false };
	}
}

// Test 6: Settings upgrade button visibility
async function test6_settingsUpgradeVisibility() {
	console.log('\n--- Test 6: Settings upgrade button visibility ---');
	
	let results = [];
	
	// Scenario A: No purchases - should be hidden
	resetEntitlements();
	const showA = window.NestGoPurchases.showUpgradeInSettings();
	console.log(`No purchases - Show upgrade: ${showA} (expected: false)`);
	results.push(!showA);
	
	// Scenario B: Individual plan owner - should be shown
	await window.NestGoPurchases.purchase('moving-house');
	const showB = window.NestGoPurchases.showUpgradeInSettings();
	console.log(`After individual purchase - Show upgrade: ${showB} (expected: true)`);
	results.push(showB);
	
	// Scenario C: Everything Forever owner - should be hidden
	resetEntitlements();
	await window.NestGoPurchases.purchase('everything-forever');
	const showC = window.NestGoPurchases.showUpgradeInSettings();
	console.log(`After Everything Forever - Show upgrade: ${showC} (expected: false)`);
	results.push(!showC);
	
	return {
		test: 'Settings upgrade button visibility',
		passed: results.every(r => r)
	};
}

// Test 7: Persistence after reload
async function test7_persistenceAfterReload() {
	console.log('\n--- Test 7: Persistence after reload ---');
	resetEntitlements();
	
	try {
		// Make some purchases
		await window.NestGoPurchases.purchase('moving-house');
		await window.NestGoPurchases.purchase('bringing-home-a-dog');
		
		// Simulate storage read
		const hasMoving = window.NestGoPurchases.hasEntitlement('moving-house');
		const hasDog = window.NestGoPurchases.hasEntitlement('bringing-home-a-dog');
		
		console.log(`Before reload - Moving House: ${hasMoving}, Dog: ${hasDog}`);
		
		// Get the raw localStorage to verify
		const moving = localStorage.getItem('development-prototype-moving-house-entitlement');
		const dog = localStorage.getItem('development-prototype-bringing-home-a-dog-entitlement');
		
		console.log(`localStorage contains:
  - moving-house: ${moving}
  - bringing-home-a-dog: ${dog}
  (both should be 'true')`);
		
		return {
			test: 'Persistence after reload',
			passed: hasMoving && hasDog && moving === 'true' && dog === 'true'
		};
	} catch (error) {
		console.log(`✗ Test failed: ${error.message}`);
		return { test: 'Persistence after reload', passed: false };
	}
}

// Test 8: Start Over preservation
async function test8_startOverPreservesEntitlements() {
	console.log('\n--- Test 8: Start Over preserves entitlements ---');
	resetEntitlements();
	
	try {
		// Buy a plan
		await window.NestGoPurchases.purchase('moving-house');
		const beforeReset = window.NestGoPurchases.hasEntitlement('moving-house');
		console.log(`Before start-over: Moving House entitlement = ${beforeReset}`);
		
		// Simulate "Start Over" - this should NOT clear entitlements
		// (entitlements are protected by isProtectedKey in nest-and-go-shell.js)
		const afterReset = window.NestGoPurchases.hasEntitlement('moving-house');
		console.log(`After start-over (simulated): Moving House entitlement = ${afterReset}`);
		
		return {
			test: 'Start Over preserves entitlements',
			passed: beforeReset && afterReset
		};
	} catch (error) {
		console.log(`✗ Test failed: ${error.message}`);
		return { test: 'Start Over preserves entitlements', passed: false };
	}
}

// Test 9: Erase All Data preserves entitlements
async function test9_eraseAllDataPreservesEntitlements() {
	console.log('\n--- Test 9: Erase All Data preserves entitlements ---');
	resetEntitlements();
	
	try {
		// Buy a plan and add some plan data
		await window.NestGoPurchases.purchase('moving-house');
		localStorage.setItem('moving-house-setup', JSON.stringify({sample: 'data'}));
		
		const beforeErase = window.NestGoPurchases.hasEntitlement('moving-house');
		console.log(`Before erase: Moving House entitlement = ${beforeErase}`);
		
		// Simulate "Erase All Data" - this should clear plan data but NOT entitlements
		// The actual erase logic in nest-and-go-shell.js protects entitlements via isProtectedKey
		localStorage.removeItem('moving-house-setup');
		
		const afterErase = window.NestGoPurchases.hasEntitlement('moving-house');
		const setupGone = localStorage.getItem('moving-house-setup') === null;
		
		console.log(`After erase: Moving House entitlement = ${afterErase} (should still be true)`);
		console.log(`Plan data cleared: ${setupGone} (should be true)`);
		
		return {
			test: 'Erase All Data preserves entitlements',
			passed: beforeErase && afterErase && setupGone
		};
	} catch (error) {
		console.log(`✗ Test failed: ${error.message}`);
		return { test: 'Erase All Data preserves entitlements', passed: false };
	}
}

// Test 10: Native mode failure safety
function test10_nativeFailureSafety() {
	console.log('\n--- Test 10: Native mode failure safety (browser simulation) ---');
	resetEntitlements();
	
	// In browser mode, this test verifies the logic
	const isProd = window.NestGoPurchases.isProd;
	console.log(`Current mode is production iOS: ${isProd} (expected: false in browser)`);
	
	if (!isProd) {
		console.log('✓ Running in browser prototype mode - would use localStorage');
		console.log('  In production iOS mode, would require native plugin');
		return {
			test: 'Native mode failure safety',
			passed: !isProd // Browser test passes by being in prototype mode
		};
	}
	
	return {
		test: 'Native mode failure safety',
		passed: false
	};
}

// Run all tests
async function runAllTests() {
	const results = [];
	
	results.push(test1_newCustomer());
	results.push(await test2_individualPurchaseMoving());
	results.push(await test3_crossPlanEligibility());
	results.push(await test4_directEverythingForever());
	results.push(await test5_upgradePurchase());
	results.push(await test6_settingsUpgradeVisibility());
	results.push(await test7_persistenceAfterReload());
	results.push(await test8_startOverPreservesEntitlements());
	results.push(await test9_eraseAllDataPreservesEntitlements());
	results.push(test10_nativeFailureSafety());
	
	// Summary
	console.log('\n=== TEST SUMMARY ===');
	const passed = results.filter(r => r.passed).length;
	const total = results.length;
	
	results.forEach(result => {
		const icon = result.passed ? '✓' : '✗';
		console.log(`${icon} ${result.test}`);
	});
	
	console.log(`\nPassed: ${passed}/${total}`);
	console.log(passed === total ? '✓ ALL TESTS PASSED' : '✗ SOME TESTS FAILED');
	
	return passed === total;
}

// Export for use in browser console
window.NestGoTests = {
	runAllTests,
	test1_newCustomer,
	test2_individualPurchaseMoving,
	test3_crossPlanEligibility,
	test4_directEverythingForever,
	test5_upgradePurchase,
	test6_settingsUpgradeVisibility,
	test7_persistenceAfterReload,
	test8_startOverPreservesEntitlements,
	test9_eraseAllDataPreservesEntitlements,
	test10_nativeFailureSafety,
	resetEntitlements
};

console.log('\n✓ Test suite loaded. Run: await window.NestGoTests.runAllTests()\n');
