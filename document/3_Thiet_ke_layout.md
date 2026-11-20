1. Cài đặt các thư viện cần thiết 
npm install -E @tabler/core @tabler/icons-webfont alpinejs htmx.org
npm install tailwindcss @tailwindcss/vite

# //Khai báo đường dẫn thư viện tabler
//Khai báo đường dẫn thư viện tabler
app.use('/tabler', express.static(
    path.resolve(__dirname, '../node_modules/@tabler/core/dist')));
app.use('/tabler-icons', express.static(
    path.resolve(__dirname, '../node_modules/@tabler/icons-webfont/dist')));
// Alpine.js
app.use('/alpine', express.static(
    path.resolve(__dirname, '../node_modules/alpinejs/dist')
));

# // HTMX
app.use('/htmx', express.static(
    path.resolve(__dirname, '../node_modules/htmx.org/dist')
));
# // Alpine.js
app.use('/alpine', express.static(
    path.resolve(__dirname, '../node_modules/alpinejs/dist')
));

<!-- Tabler -->
<link rel="stylesheet" href="/tabler/css/tabler.min.css">

<!-- Tabler Icons -->
<link rel="stylesheet" href="/tabler-icons/tabler-icons.min.css">

<!-- HTMX -->
<script src="/htmx/htmx.min.js"></script>

<!-- Alpine.js -->
<script defer src="/alpine/cdn.min.js"></script>

<!-- Tabler JS -->
<script src="/tabler/js/tabler.min.js"></script>