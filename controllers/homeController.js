const express = require('express');
const db = require('../db/models');

const getIndex = (req, res, next) => {
    try {
        let errorMessages = req.flash('error');
        let successMessages = req.flash('success');
        return res.render('pages/index', { errorMessages, successMessages });
    } catch (e) {
        console.log(e);
        res.status(500).send('Internal Server Error');
    }
}

module.exports = {
    getIndex
}