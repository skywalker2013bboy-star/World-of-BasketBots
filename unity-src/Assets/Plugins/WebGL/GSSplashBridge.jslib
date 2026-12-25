mergeInto(LibraryManager.library, {
  GSNotifyMenuReady: function () {
    if (typeof window !== 'undefined' && typeof window.onBasketBotsMenuReady === 'function') {
      window.onBasketBotsMenuReady();
    }
  }
});
