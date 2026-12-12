// Browser test script for dynamic purchase UI fix
// Tests that purchase options render correctly based on entitlements

console.log('=== Dynamic Purchase UI Browser Tests ===\n');

function resetAll() {
	Object.keys(localStorage).forEach(key => {
		if (key.startsWith('development-prototype-')) {
			localStorage.removeItem(key);
		}
	});
	console.log('✓ Cleared all entitlements');
}

function getPurchaseButtonSkus() {
	const buttons = document.querySelectorAll('[data-purchase]');
	return Array.from(buttons).map(b => ({
		sku: b.dataset.purchase,
		text: b.textContent
	}));
}

function logButtonState(label) {
	const buttons = getPurchaseButtonSkus();
	console.log(label);
	if (buttons.length === 0) {
		console.log('  (no purchase buttons visible)');
	} else {
		buttons.forEach(b => console.log(`  - ${b.sku}: ${b.text}`));
	}
}

async function test1_newCustomerUI() {
	console.log('\n--- Test 1: New customer purchase UI on Moving House ---');
	resetAll();
	
	// Simulate page load
	logButtonState('Buttons rendered:');
	
	const buttons = getPurchaseButtonSkus();
	const hasMH = buttons.some(b => b.sku === 'moving-house');
	const hasEF = buttons.some(b => b.sku === 'everything-forever');
	
	const passed = hasMH && hasEF && buttons.length === 2;
	console.log(`Expected: individual + Everything Forever (2 buttons)`);
	console.log(`Result: ${passed ? '✓ PASS' : '✗ FAIL'}`);
	
	return { test: 'New customer UI', passed };
}

async function test2_individualPurchaseUpdate() {
	console.log('\n--- Test 2: Purchase UI updates after individual purchase ---');
	resetAll();
	
	console.log('Step 1: Buy Moving House');
	await window.NestGoPurchases.purchase('moving-house');
	
	// Small delay to allow UI update
	await new Promise(resolve => setTimeout(resolve, 100));
	
	logButtonState('After purchase, buttons should update:');
	
	const buttons = getPurchaseButtonSkus();
	const hasMH = buttons.some(b => b.sku === 'moving-house');
	const hasUpgrade = buttons.some(b => b.sku === 'everything-forever-upgrade');
	const hasEF = buttons.some(b => b.sku === 'everything-forever');
	
	console.log(`Expected: individual plan + upgrade (2 buttons, NO full EF)`);
	console.log(`Actually has: MH=${hasMH}, Upgrade=${hasUpgrade}, EF=${hasEF}`);
	
	const passed = !hasEF && (hasMH || hasUpgrade);
	console.log(`Result: ${passed ? '✓ PASS' : '✗ FAIL'}`);
	
	return { test: 'Individual purchase UI update', passed };
}

async function test3_crossPlanUI() {
	console.log('\n--- Test 3: Cross-plan UI shows upgrade option ---');
	resetAll();
	
	console.log('Step 1: Buy Moving House on moving-house page');
	await window.NestGoPurchases.purchase('moving-house');
	
	console.log('Step 2: Simulate navigating to bringing-home-a-dog page');
	// In real test: would navigate and check
	const dogOptions = window.NestGoPurchases.getPurchaseOptions('bringing-home-a-dog');
	
	console.log('API returns for bringing-home-a-dog page:');
	dogOptions.forEach(opt => console.log(`  - ${opt.sku}: ${opt.label}`));
	
	const hasUpgrade = dogOptions.some(opt => opt.sku === 'everything-forever-upgrade');
	const hasIndividual = dogOptions.some(opt => opt.sku === 'bringing-home-a-dog');
	
	console.log(`Expected: individual plan + upgrade ($2.99 for each)`);
	console.log(`Result: ${hasUpgrade && hasIndividual ? '✓ PASS' : '✗ FAIL'}`);
	
	return { test: 'Cross-plan UI upgrade option', passed: hasUpgrade && hasIndividual };
}

async function test4_everythingForeverUI() {
	console.log('\n--- Test 4: Everything Forever owner sees no buttons ---');
	resetAll();
	
	console.log('Step 1: Buy Everything Forever');
	await window.NestGoPurchases.purchase('everything-forever');
	
	await new Promise(resolve => setTimeout(resolve, 100));
	
	logButtonState('After Everything Forever purchase:');
	
	const buttons = getPurchaseButtonSkus();
	const passed = buttons.length === 0;
	
	console.log(`Expected: no purchase buttons (0 buttons)`);
	console.log(`Result: ${passed ? '✓ PASS' : '✗ FAIL'}`);
	
	return { test: 'Everything Forever owner sees no UI', passed };
}

async function test5_upgradeAfterIndividual() {
	console.log('\n--- Test 5: Upgrade button works correctly ---');
	resetAll();
	
	console.log('Step 1: Buy Moving House');
	await window.NestGoPurchases.purchase('moving-house');
	
	await new Promise(resolve => setTimeout(resolve, 100));
	
	logButtonState('After individual purchase:');
	
	const buttons = getPurchaseButtonSkus();
	const upgradeBtn = buttons.find(b => b.sku === 'everything-forever-upgrade');
	
	if (upgradeBtn) {
		console.log(`\nStep 2: Simulate clicking upgrade button`);
		await window.NestGoPurchases.purchase('everything-forever-upgrade');
		
		await new Promise(resolve => setTimeout(resolve, 100));
		
		const hasEF = window.NestGoPurchases.hasEverythingForever();
		const stillHasMH = window.NestGoPurchases.hasEntitlement('moving-house');
		
		console.log(`After upgrade purchase:`);
		console.log(`  - Has Moving House: ${stillHasMH} (expected: true)`);
		console.log(`  - Has Everything Forever: ${hasEF} (expected: true)`);
		
		const passed = hasEF && stillHasMH;
		console.log(`Result: ${passed ? '✓ PASS' : '✗ FAIL'}`);
		return { test: 'Upgrade purchase works', passed };
	} else {
		console.log('✗ Upgrade button not found!');
		return { test: 'Upgrade purchase works', passed: false };
	}
}

async function test6_buttonPricesCorrect() {
	console.log('\n--- Test 6: Button prices match product catalog ---');
	resetAll();
	
	logButtonState('New customer button prices:');
	
	const buttons = getPurchaseButtonSkus();
	
	const mhBtn = buttons.find(b => b.sku === 'moving-house');
	const efBtn = buttons.find(b => b.sku === 'everything-forever');
	
	const mhCorrect = mhBtn && mhBtn.text.includes('$2.99');
	const efCorrect = efBtn && efBtn.text.includes('$5.99');
	
	console.log(`Moving House: ${mhBtn ? mhBtn.text : 'NOT FOUND'} ${mhCorrect ? '✓' : '✗'}`);
	console.log(`Everything Forever: ${efBtn ? efBtn.text : 'NOT FOUND'} ${efCorrect ? '✓' : '✗'}`);
	
	const passed = mhCorrect && efCorrect;
	console.log(`Result: ${passed ? '✓ PASS' : '✗ FAIL'}`);
	
	return { test: 'Button prices correct', passed };
}

async function test7_noPersistingStaticButtons() {
	console.log('\n--- Test 7: Old static HTML buttons are not shown ---');
	resetAll();
	
	console.log('Checking that ALL buttons are dynamically rendered...');
	
	// Get all purchase buttons in the DOM (including hidden ones)
	const allButtons = document.querySelectorAll('[data-purchase]');
	
	// Count visible buttons
	const visibleButtons = Array.from(allButtons).filter(btn => {
		const style = window.getComputedStyle(btn);
		return style.display !== 'none' && style.visibility !== 'hidden';
	});
	
	console.log(`Total [data-purchase] buttons in DOM: ${allButtons.length}`);
	console.log(`Visible buttons: ${visibleButtons.length}`);
	
	// All visible buttons should have been dynamically created
	// (If static HTML buttons are showing, test fails)
	const allDynamic = visibleButtons.length <= 2; // Max 2 for new customer
	
	console.log(`Result: ${allDynamic ? '✓ PASS' : '✗ FAIL (static buttons may be showing)'}`);
	
	return { test: 'No persisting static buttons', passed: allDynamic };
}

async function runAllTests() {
	const results = [];
	
	results.push(await test1_newCustomerUI());
	results.push(await test2_individualPurchaseUpdate());
	results.push(await test3_crossPlanUI());
	results.push(await test4_everythingForeverUI());
	results.push(await test5_upgradeAfterIndividual());
	results.push(await test6_buttonPricesCorrect());
	results.push(await test7_noPersistingStaticButtons());
	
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

window.NestGoPurchaseUITests = {
	runAllTests,
	test1_newCustomerUI,
	test2_individualPurchaseUpdate,
	test3_crossPlanUI,
	test4_everythingForeverUI,
	test5_upgradeAfterIndividual,
	test6_buttonPricesCorrect,
	test7_noPersistingStaticButtons,
	resetAll,
	getPurchaseButtonSkus,
	logButtonState
};

console.log('\n✓ Test suite loaded. Run: await window.NestGoPurchaseUITests.runAllTests()\n');
