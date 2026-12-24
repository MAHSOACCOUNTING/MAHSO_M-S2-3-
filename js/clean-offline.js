(function () {
  try {
    Object.keys(localStorage).forEach(function (k) {
      if (/^mahso_(customers_state|customers_queue|sales_data)/.test(k) || /^mahso_.*(offline|queue)/.test(k)) {
        localStorage.removeItem(k);
      }
    });
  } catch (e) {}
})();
