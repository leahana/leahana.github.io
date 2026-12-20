(() => {
  // 移动端只折叠正文顶部目录，桌面的浮动目录与定位仍交给主题。
  const prepareContents = () => {
    const list = document.querySelector('.kratos-post-inner-toc > ol.toc');
    if (!list) return;
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = '文章目录';
    list.replaceWith(details);
    details.append(summary, list);
  };
  prepareContents();
  window.addEventListener('pjax:complete', () => {
    prepareContents();
    // 主题在替换 #main 前用旧横幅高度定位，换页后按实际高度校准。
    const nav = document.getElementById('kratos-desktop-topnav');
    const posts = document.getElementById('kratos-blog-post');
    if (location.hash || !posts || !nav?.offsetHeight) return;
    window.scrollTo({
      top: posts.offsetTop - nav.offsetHeight,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  });

  // 原主题以无 href 的链接切换移动菜单，为它补上键盘和读屏支持。
  const toggle = document.getElementById('kratos-nav-toggle');
  if (!toggle) return;
  toggle.tabIndex = 0;
  toggle.setAttribute('role', 'button');
  toggle.setAttribute('aria-label', '导航菜单');
  toggle.setAttribute('aria-controls', 'offcanvas-menu');
  const syncMenu = () => {
    toggle.setAttribute('aria-expanded', String(toggle.parentElement.classList.contains('toon')));
  };
  syncMenu();
  new MutationObserver(syncMenu).observe(toggle.parentElement, { attributeFilter: ['class'] });
  toggle.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      toggle.click();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      toggle.click();
      toggle.focus();
    }
  });
})();
