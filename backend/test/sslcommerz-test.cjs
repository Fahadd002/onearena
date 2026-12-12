/**
 * SSLCommerz Connectivity Diagnostic Test
 * 
 * This test checks if the SSLCommerz backend is reachable and properly configured.
 * Run with: node test/sslcommerz-test.cjs
 */

const https = require('https');
const http = require('http');
const { URLSearchParams } = require('url');

const config = {
  SSLCOMMERZ_STORE_ID: 'oners6af7f47baa657',
  SSLCOMMERZ_STORE_PASSWORD: 'oners6af7f47baa657@ssl',
  SSLCOMMERZ_IS_LIVE: false,
  SSLCOMMERZ_ENDPOINT_SANDBOX: 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php',
  SSLCOMMERZ_ENDPOINT_LIVE: 'https://securepay.sslcommerz.com/gwprocess/v4/api.php',
};

const endpoint = config.SSLCOMMERZ_IS_LIVE
  ? config.SSLCOMMERZ_ENDPOINT_LIVE
  : config.SSLCOMMERZ_ENDPOINT_SANDBOX;

console.log('🔍 SSLCommerz Connectivity Test\n');
console.log('Configuration:');
console.log(`  Environment: ${config.SSLCOMMERZ_IS_LIVE ? 'LIVE' : 'SANDBOX'}`);
console.log(`  Store ID: ${config.SSLCOMMERZ_STORE_ID}`);
console.log(`  Endpoint: ${endpoint}`);
console.log(`  Node.js Version: ${process.version}\n`);

async function testSSLCommerz() {
  console.log('⏳ Testing connection to SSLCommerz...\n');

  const params = new URLSearchParams({
    store_id: config.SSLCOMMERZ_STORE_ID,
    store_passwd: config.SSLCOMMERZ_STORE_PASSWORD,
    total_amount: '100.00',
    currency: 'BDT',
    tran_id: 'TEST_' + Date.now(),
    success_url: 'http://localhost:4000/api/v1/subscription/return/success',
    fail_url: 'http://localhost:4000/api/v1/subscription/return/fail',
    cancel_url: 'http://localhost:4000/api/v1/subscription/return/cancel',
    ipn_url: 'http://localhost:4000/api/v1/subscription/ipn',
    cus_name: 'Test User',
    cus_email: 'test@example.com',
    cus_phone: '01700000000',
    product_category: 'Subscription',
    product_name: 'Test Plan',
    product_profile: 'non-physical-goods',
    shipping_method: 'NO',
  });

  const body = params.toString();

  return new Promise((resolve, reject) => {
    const url = new URL(endpoint);
    const options = {
      hostname: url.hostname,
      port: 443,
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body),
        'Accept': 'application/json',
      },
      timeout: 15000,
      agent: new https.Agent({
        keepAlive: true,
        rejectUnauthorized: true,
      }),
    };

    console.log('📡 Sending POST request...');
    console.log(`   Host: ${options.hostname}`);
    console.log(`   Path: ${options.path}`);
    console.log(`   Timeout: ${options.timeout}ms\n`);

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        console.log('✅ Connected to SSLCommerz\n');
        console.log('Response Status:', res.statusCode);
        console.log('Response Headers:', res.headers);
        console.log('Response Body:', data);

        try {
          const json = JSON.parse(data);
          console.log('\n📊 Parsed Response:');
          console.log(JSON.stringify(json, null, 2));

          if (json.GatewayPageURL) {
            console.log('\n✅ SUCCESS: SSLCommerz is responding correctly!');
            console.log('Gateway URL received:', json.GatewayPageURL);
            resolve(true);
          } else if (json.status === 'FAILED') {
            console.log('\n⚠️  SSLCommerz returned FAILED status');
            console.log('Reason:', json.failedreason);
            resolve(false);
          } else {
            console.log('\n⚠️  Unexpected response from SSLCommerz');
            resolve(false);
          }
        } catch (e) {
          console.log('\n⚠️  Could not parse JSON response');
          resolve(false);
        }
      });
    });

    req.on('error', (err) => {
      console.log('❌ Connection Error:\n');
      console.log(`   Error: ${err.message}`);
      console.log(`   Code: ${err.code}`);
      console.log(`   Errno: ${err.errno}`);

      if (err.code === 'ENOTFOUND') {
        console.log('\n📍 Diagnosis: DNS resolution failed');
        console.log('   → Check your internet connection');
        console.log('   → Check if SSLCommerz domain is accessible');
      } else if (err.code === 'ETIMEDOUT' || err.code === 'ESOCKETTIMEDOUT') {
        console.log('\n📍 Diagnosis: Connection timeout');
        console.log('   → SSLCommerz server is not responding');
        console.log('   → Check your network/firewall settings');
        console.log('   → Try again later if SSLCommerz is down');
      } else if (err.code === 'CERT_HAS_EXPIRED' || err.code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE') {
        console.log('\n📍 Diagnosis: SSL certificate issue');
        console.log('   → Update your Node.js version');
        console.log('   → Check system certificate store');
      } else if (err.code === 'ECONNREFUSED') {
        console.log('\n📍 Diagnosis: Connection refused');
        console.log('   → SSLCommerz server is not accepting connections');
      }

      reject(err);
    });

    req.on('timeout', () => {
      console.log('❌ Request Timeout\n');
      console.log('   Network request took too long (>15s)');
      console.log('   → Check your internet speed');
      console.log('   → Try again later if network is slow');
      req.destroy();
      reject(new Error('Request timeout'));
    });

    req.write(body);
    req.end();
  });
}

// Run the test
testSSLCommerz()
  .then((success) => {
    if (success) {
      console.log('\n✅ SSLCommerz is properly configured and reachable!');
      process.exit(0);
    } else {
      console.log('\n❌ SSLCommerz connectivity test failed');
      process.exit(1);
    }
  })
  .catch((err) => {
    console.log('\n❌ SSLCommerz Test Failed');
    console.log('Error:', err.message);
    process.exit(1);
  });
