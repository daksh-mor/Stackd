document.addEventListener('DOMContentLoaded', () => {
  const toggleBtn = document.getElementById('theme-toggle');
  
  // Load stored theme preference or default to light
  const storedTheme = localStorage.getItem('stackd_theme') || 'light';
  document.documentElement.setAttribute('data-theme', storedTheme);
  updateToggleIcon(storedTheme);

  toggleBtn.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('stackd_theme', next);
    updateToggleIcon(next);
  });

  function updateToggleIcon(theme) {
    toggleBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
});
