// side-navbar.js
document.addEventListener('DOMContentLoaded', function() {
  // Set active link based on current page
  const currentPage = window.location.pathname.split('/').pop();
  const navLinks = document.querySelectorAll('.nav-link');
  
  navLinks.forEach(link => {
    if (link.getAttribute('href') === currentPage) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Mobile menu toggle (if needed)
  const menuToggle = document.createElement('button');
  menuToggle.innerHTML = '☰';
  menuToggle.style.cssText = 'position: fixed; top: 15px; left: 15px; z-index: 1001; background: var(--accent); color: white; border: none; padding: 10px; border-radius: 5px; display: none;';
  
  document.body.appendChild(menuToggle);
  
  // Show/hide on mobile
  function checkScreenSize() {
    if (window.innerWidth <= 768) {
      menuToggle.style.display = 'block';
      document.querySelector('.main-content').style.marginLeft = '0';
    } else {
      menuToggle.style.display = 'none';
      document.querySelector('.side-navbar').classList.remove('open');
      document.querySelector('.main-content').style.marginLeft = '250px';
    }
  }
  
  menuToggle.addEventListener('click', function() {
    document.querySelector('.side-navbar').classList.toggle('open');
  });
  
  checkScreenSize();
  window.addEventListener('resize', checkScreenSize);
});