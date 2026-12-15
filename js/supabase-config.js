// Both values are public by design; the rules in setup.sql protect the data.
// NEVER put a secret key (sb_secret_... or service_role) in this file.
window.FS_SUPABASE = {
  url: 'https://qcmsgdyvarkprmavevzq.supabase.co',
  publishableKey: 'sb_publishable_oXJ7R244ZtGaRrTjCLImQw_HwjxcBCo',
  google: false         // set to true once Google sign-in is turned on in Supabase
};
