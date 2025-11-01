// Small utilities used across pages
(function(){
  window.App = {
    formatNumber(n){ return typeof n==='number'?n.toLocaleString():n},
    download(filename, content){
      const blob = new Blob([content],{type:'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    },
    copyToClipboard(text){
      if(navigator.clipboard) return navigator.clipboard.writeText(text);
      const ta = document.createElement('textarea'); ta.value=text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); return Promise.resolve();
    },
    // Hamburger menu toggle for mobile
    initHamburgerMenu(){
      const hamburger = document.querySelector('.hamburger-menu');
      const mobileNav = document.querySelector('.mobile-nav');
      if(hamburger && mobileNav){
        hamburger.addEventListener('click', () => {
          mobileNav.classList.toggle('hidden');
        });
      }
    }
  };
})();
