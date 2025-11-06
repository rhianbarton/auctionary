const core = require("../controllers/core.server.controllers");
const { authenticate, optionalAuth } = require("../lib/authentication");

module.exports = function(app) {
  app.route("/item")
    .post(authenticate, core.create_item);

  app.route("/item/:item_id")
    .get(core.get_item);

  app.route("/item/:item_id/bid")
    .post(authenticate, core.place_bid)
    .get(core.get_bids);

  app.route("/search")
    .get(optionalAuth, core.search_items);
};