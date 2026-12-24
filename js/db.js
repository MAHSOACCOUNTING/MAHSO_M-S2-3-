(function () {
  if (!window.db) {
    if (window.supabaseClient) window.db = window.supabaseClient;
    else if (window.supabase) window.db = window.supabase.createClient(
      "https://iyyievgiowtgvfthkekb.supabase.co",
      "sb_publishable_Nlu-pxGeOzg_Z6LkfModWw_4ZKexDNl");
  }
})();

