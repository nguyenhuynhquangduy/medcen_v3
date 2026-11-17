const express = require('express');
const path = require('node:path');
const configureEdge = require('./config/edge');
const app = express();
require('dotenv').config();
const PORT = process.env.PORT || 3000;

//Cấu hình edge.js
let edge;

app.engine('edge', (filePath, options, callback) => {
    const template = path.relative(viewsPath, filePath)
        .replace(/\.edge$/, '')
        .split(path.sep)
        .join('/');

    app.locals.edge
        .render(template, options)
        .then(html => callback(null, html), callback);
});

const viewsPath = path.join(__dirname, 'views');

app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'edge');

app.listen(PORT, () => {
    console.log(`[3] Server running: http://localhost:${PORT}`);
});
