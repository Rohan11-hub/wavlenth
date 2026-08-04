/* ============================================
   WAVELENGTH — ANALYTICS PAGE LOGIC
   Loads stats and triggers animations.
============================================ */

redirectIfLoggedOut();

document.addEventListener('DOMContentLoaded', () => {
  // Animate the progress bars to their width on load
  const bars = document.querySelectorAll('.bar-inner');
  
  // Stagger the animation of the bars
  bars.forEach((bar, index) => {
    const finalWidth = bar.style.width;
    bar.style.width = '0%';
    
    setTimeout(() => {
      bar.style.width = finalWidth;
    }, 100 + (index * 150));
  });
});
