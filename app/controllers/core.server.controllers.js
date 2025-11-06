const Joi = require("joi");
const core = require("../models/core.server.model");

//---------------------------------------------------
// Validation Schemas
//---------------------------------------------------

// Schema for creating an item
const itemSchema = Joi.object({
  name: Joi.string().min(1).required(),
  description: Joi.string().min(1).required(),
  starting_bid: Joi.number().positive().required(),
  end_date: Joi.number()
    .integer()
    .min(Date.now() + 1000) // must be in the future
    .required()
    .messages({
      "number.base": "End date must be a Unix timestamp (number)",
      "number.min": "End date must be in the future"
    })
}).strict().options({ convert: true });

// Schema for placing a bid
const bidSchema = Joi.object({
  amount: Joi.number().positive().required()
}).strict();

//---------------------------------------------------
// POST /item
//---------------------------------------------------

const create_item = (req, res) => {
  const { error, value } = itemSchema.validate(req.body);
  if (error) return res.status(400).json({ error_message: error.details[0].message });

  const endDate = value.end_date;

  // Final check: must be a valid timestamp in the future
  if (typeof endDate !== "number" || endDate <= Date.now()) {
    return res.status(400).json({ error_message: "End date must be a future Unix timestamp" });
  }

  core.createItem(req.user_id, { ...value, end_date: endDate }, (err, item_id) => {
    if (err) return res.status(500).json({ error_message: "Server error" });
    res.status(201).json({ item_id });
  });
};

//---------------------------------------------------
// GET /item/:item_id
//---------------------------------------------------

const get_item = (req, res) => {
  const item_id = parseInt(req.params.item_id);
  if (isNaN(item_id)) return res.status(400).json({ error_message: "Invalid item ID" });

  core.getItemDetails(item_id, (err, item) => {
    if (err) return res.status(500).json({ error_message: "Server error" });
    if (!item) return res.status(404).json({ error_message: "Item not found" });
    res.status(200).json(item);
  });
};

//---------------------------------------------------
// POST /item/:item_id/bid
//---------------------------------------------------

const place_bid = (req, res) => {
  const item_id = parseInt(req.params.item_id);
  if (isNaN(item_id)) return res.status(400).json({ error_message: "Invalid item ID" });

  const { error, value } = bidSchema.validate(req.body);
  if (error) return res.status(400).json({ error_message: error.details[0].message });

  core.getItemCreator(item_id, (err, creator_id) => {
    if (err) return res.status(500).json({ error_message: "Server error" });
    if (!creator_id) return res.status(404).json({ error_message: "Item not found" });
    if (creator_id === req.user_id) {
      return res.status(403).json({ error_message: "You cannot bid as the seller on this item" });
    }

    core.getCurrentBid(item_id, (err, current_bid) => {
      if (err) return res.status(500).json({ error_message: "Server error" });
      if (value.amount <= current_bid) {
        return res.status(400).json({ error_message: "Bid must be higher than current bid" });
      }

      core.placeBid(item_id, req.user_id, value.amount, (err) => {
        if (err) return res.status(500).json({ error_message: "Server error" });
        res.status(201).json({ message: "Bid received" });
      });
    });
  });
};

//---------------------------------------------------
// GET /item/:item_id/bid
//---------------------------------------------------

const get_bids = (req, res) => {
  const item_id = parseInt(req.params.item_id);
  if (isNaN(item_id)) return res.status(400).json({ error_message: "Invalid item ID" });

  core.getItemDetails(item_id, (err, item) => {
    if (err) return res.status(500).json({ error_message: "Server error" });
    if (!item) return res.status(404).json({ error_message: "Item not found" });

    core.getBidHistory(item_id, (err, bids) => {
      if (err) return res.status(500).json({ error_message: "Server error" });
      res.status(200).json(bids || []);
    });
  });
};

//---------------------------------------------------
// GET /search
//---------------------------------------------------

const search_items = (req, res) => {
  const q = req.query.q || "";
  const status = req.query.status || null;
  const limit = parseInt(req.query.limit) || 10;
  const offset = parseInt(req.query.offset) || 0;

  const validStatuses = ["OPEN", "BID", "ARCHIVE"];
  if (status && !validStatuses.includes(status)) {
    return res.status(400).json({ error_message: "Invalid status" });
  }

  if (status && !req.user_id) {
    return res.status(400).json({ error_message: "Authentication required for status filter" });
  }

  core.searchItems(q, status, req.user_id, limit, offset, (err, items) => {
    if (err) return res.status(500).json({ error_message: "Server error" });
    res.status(200).json(items || []);
  });
};

module.exports = {
  create_item,
  get_item,
  place_bid,
  get_bids,
  search_items
};