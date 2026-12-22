// Applies the theme chosen with the toggle before the first paint (no flash). A file rather than an inline
// script, so the CSP needs no `'unsafe-inline'`.
const theme = localStorage.getItem("theme");
if (theme) document.documentElement.dataset.theme = theme;
