// Minimal Pesapal (v3 API) client. Works against the sandbox by default.
// Real deposit charging needs PESAPAL_CONSUMER_KEY / PESAPAL_CONSUMER_SECRET
// / PESAPAL_IPN_ID set in the environment — see README.md > "Getting Pesapal
// credentials". Until then, submitOrder() returns a clearly-marked stub
// response so the rest of the booking flow can be tested end to end.

const BASE_URL = process.env.PESAPAL_ENV === 'production'
  ? 'https://pay.pesapal.com/v3'
  : 'https://cybqa.pesapal.com/pesapalv3';

function hasCredentials() {
  return Boolean(process.env.PESAPAL_CONSUMER_KEY && process.env.PESAPAL_CONSUMER_SECRET);
}

let cachedToken = null;
let cachedTokenExpiry = 0;

async function getAuthToken() {
  if (cachedToken && Date.now() < cachedTokenExpiry) return cachedToken;

  const res = await fetch(`${BASE_URL}/api/Auth/RequestToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      consumer_key: process.env.PESAPAL_CONSUMER_KEY,
      consumer_secret: process.env.PESAPAL_CONSUMER_SECRET,
    }),
  });
  if (!res.ok) throw new Error(`Pesapal auth failed (${res.status})`);
  const data = await res.json();
  cachedToken = data.token;
  // Tokens are valid ~5 minutes; refresh a little early.
  cachedTokenExpiry = Date.now() + 4 * 60 * 1000;
  return cachedToken;
}

/**
 * Submits an order to Pesapal and returns the redirect URL the client
 * should be sent to (or an STK-style prompt, depending on integration).
 * Falls back to a stub when no Pesapal credentials are configured yet.
 */
async function submitOrder({ reference, amount, description, email, phone, firstName, lastName }) {
  if (!hasCredentials()) {
    return {
      stub: true,
      order_tracking_id: null,
      redirect_url: null,
      message: 'Pesapal credentials are not configured yet — no real payment request was sent.',
    };
  }

  const token = await getAuthToken();
  const callbackUrl = process.env.PESAPAL_CALLBACK_URL || process.env.APP_BASE_URL;

  const res = await fetch(`${BASE_URL}/api/Transactions/SubmitOrderRequest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      id: reference,
      currency: 'KES',
      amount,
      description,
      callback_url: callbackUrl,
      notification_id: process.env.PESAPAL_IPN_ID,
      billing_address: {
        email_address: email,
        phone_number: phone,
        first_name: firstName,
        last_name: lastName || firstName,
        country_code: 'KE',
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Pesapal order submission failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return {
    stub: false,
    order_tracking_id: data.order_tracking_id,
    redirect_url: data.redirect_url,
  };
}

module.exports = { submitOrder, hasCredentials };
