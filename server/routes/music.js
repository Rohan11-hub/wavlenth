// routes/music.js
const express = require('express');
const router = express.Router();
const {
  getAllPlaylists,
  getPlaylist,
  getFavourites,
  addFavourite,
  removeFavourite,
  getRecentlyPlayed,
  logPlay,
} = require('../controllers/musicController');
const protect = require('../middleware/auth');

router.use(protect);

router.get('/playlists', getAllPlaylists);
router.get('/playlists/:id', getPlaylist);
router.get('/me/favourites', getFavourites);
router.post('/me/favourites/:id', addFavourite);
router.delete('/me/favourites/:id', removeFavourite);
router.get('/me/recent', getRecentlyPlayed);
router.post('/me/recent/:id', logPlay);

module.exports = router;
