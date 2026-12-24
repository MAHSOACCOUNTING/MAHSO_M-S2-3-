
const SUPABASE_URL = "https://iyyievgiowtgvfthkekb.supabase.co";
const SUPABASE_KEY = "sb_publishable_Nlu-pxGeOzg_Z6LkfModWw_4ZKexDNl";

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
async function checkLogin() {
  const { data, error } = await window.supabaseClient.auth.getSession();

  if (error) {
    console.error("Session error:", error);
    return false;
  }

  return !!data.session;
}

