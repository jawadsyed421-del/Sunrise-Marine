/* Opens WhatsApp chats in the regular WhatsApp app.
 *
 * Plain wa.me links go through a web page first and then open whichever WhatsApp
 * the phone has as default (often WhatsApp Business). On Android we instead open
 * the regular WhatsApp app (com.whatsapp) directly. If it isn't installed, the phone
 * falls back to the normal wa.me link. Inside the Sunrise Marine app the same link
 * is caught natively and opened straight in WhatsApp.
 * iPhone and desktop keep using wa.me, which works well there.
 */
(function () {
  var isAndroid = /Android/i.test(navigator.userAgent);

  function waUrl(phone, text) {
    return 'https://wa.me/' + phone + (text ? '?text=' + encodeURIComponent(text) : '');
  }
  function androidUrl(phone, text) {
    return 'intent://send?phone=' + phone + (text ? '&text=' + encodeURIComponent(text) : '') +
      '#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=' +
      encodeURIComponent(waUrl(phone, text)) + ';end';
  }
  function open(phone, text) {
    if (isAndroid) location.href = androidUrl(phone, text);
    else window.open(waUrl(phone, text), '_blank', 'noopener');
  }
  window.openWhatsApp = open;

  // Route every wa.me link on the page through open().
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
    if (!a || !isAndroid) return;
    var u = new URL(a.href);
    var phone = u.pathname.replace(/\D/g, '');
    if (!phone) return;
    e.preventDefault();
    open(phone, u.searchParams.get('text') || '');
  });
})();
