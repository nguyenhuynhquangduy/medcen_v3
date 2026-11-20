const express = require('express');
const db = require('../db/models');

const getIndex = (req, res, next) => {
    try {
        let errorMessages = req.flash('error');
        let successMessages = req.flash('success');
        const contextDist = {
            errorMessages, successMessages,
            title: "MEDCEN APP"
        }
        return res.render('pages/index', contextDist);
    } catch (e) {
        console.log(e);
        res.status(500).send('Internal Server Error');
    }
}
const showInfo = (req, res, next) => {
    try {
        let errorMessages = req.flash('error');
        let successMessages = req.flash('success');
        // const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
        const ip = req.socket.remoteAddress;
        const ip2 = req.ip;
        const method = req.method;
        const url = req.url;
        const headers = req.headers;
        // headers: JSON.stringify(req.headers, null, 2)
        const title = "Show Info"
        const contextDist = {
            ip,
            ip2,
            method,
            url,
            headers,
            errorMessages,
            successMessages,
            title
        }
        return res.render('pages/info', contextDist);

    } catch (e) {
        console.log(e);
        res.status(500).send('Internal Server Error');
    }
}
module.exports = {
    getIndex
    , showInfo
}