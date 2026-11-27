const express = require('express');
const db = require('../db/models');

const getIndex = (req, res, next) => {
    try {
        const contextDist = {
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
        // const ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress;
        const ip = req.socket.remoteAddress;
        const ip2 = req.ip;
        const method = req.method;
        const url = req.url;
        const headers = req.headers;
        const user = req.user;
        // headers: JSON.stringify(req.headers, null, 2)
        const title = "Show Info"
        console.log("session.passport:", req.session?.passport);
        console.log("req.user:", req.user);
        // console.log("req :", req);
        const contextDist = {
            ip,
            ip2,
            method,
            url,
            headers,
            title,
            user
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