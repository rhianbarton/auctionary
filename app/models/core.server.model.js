const db = require("../../database");

//---------------------------------------------------
// Create item
//---------------------------------------------------

// Insert a new item into the items table
exports.createItem = (user_id, item, done) => {
  const sql = `
    INSERT INTO items (name, description, starting_bid, start_date, end_date, creator_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `;
  const now = Date.now();
  const params = [item.name, item.description, item.starting_bid, now, item.end_date, user_id];

  db.run(sql, params, function(err) {
    if (err) return done(err);
    done(null, this.lastID); // Return new item_id
  });
};

//---------------------------------------------------
// Get item details
//---------------------------------------------------

// Retrieve full item details including creator and current bid info
exports.getItemDetails = (item_id, done) => {
  const sql = `
    SELECT 
      i.item_id, i.name, i.description, i.starting_bid, i.start_date, i.end_date,
      i.creator_id, u.first_name, u.last_name,
      COALESCE(b.amount, i.starting_bid) AS current_bid,
      b.user_id AS current_bid_user_id,
      bu.first_name AS current_bid_first_name,
      bu.last_name AS current_bid_last_name
    FROM items i
    JOIN users u ON i.creator_id = u.user_id
    LEFT JOIN (
      SELECT item_id, user_id, amount
      FROM bids
      WHERE item_id = ?
      ORDER BY amount DESC
      LIMIT 1
    ) b ON i.item_id = b.item_id
    LEFT JOIN users bu ON b.user_id = bu.user_id
    WHERE i.item_id = ?
  `;

  db.get(sql, [item_id, item_id], (err, row) => {
    if (err) return done(err);
    if (!row) return done(null, null);

    const result = {
      item_id: row.item_id,
      name: row.name,
      description: row.description,
      starting_bid: row.starting_bid,
      start_date: row.start_date,
      end_date: row.end_date,
      creator_id: row.creator_id,
      first_name: row.first_name,
      last_name: row.last_name,
      current_bid: row.current_bid,
      current_bid_holder: row.current_bid_user_id
        ? {
            user_id: row.current_bid_user_id,
            first_name: row.current_bid_first_name,
            last_name: row.current_bid_last_name
          }
        : null
    };

    done(null, result);
  });
};

//---------------------------------------------------
// Get item's creator
//---------------------------------------------------

// Retrieve the creator_id of a specific item
exports.getItemCreator = (item_id, done) => {
  const sql = `SELECT creator_id FROM items WHERE item_id = ?`;
  db.get(sql, [item_id], (err, row) => {
    if (err) return done(err);
    if (!row) return done(null, null);
    done(null, row.creator_id);
  });
};

//---------------------------------------------------
// Get current bid
//---------------------------------------------------

// Retrieve the highest bid or fallback to starting bid
exports.getCurrentBid = (item_id, done) => {
  const sql = `
    SELECT COALESCE(MAX(b.amount), i.starting_bid) AS current_bid
    FROM items i
    LEFT JOIN bids b ON i.item_id = b.item_id
    WHERE i.item_id = ?
  `;
  db.get(sql, [item_id], (err, row) => {
    if (err) return done(err);
    done(null, row.current_bid || 0);
  });
};

//---------------------------------------------------
// Place a bid
//---------------------------------------------------

// Insert a new bid into the bids table
exports.placeBid = (item_id, user_id, amount, done) => {
  const sql = `
    INSERT INTO bids (item_id, user_id, amount, timestamp)
    VALUES (?, ?, ?, ?)
  `;
  const timestamp = Date.now();
  db.run(sql, [item_id, user_id, amount, timestamp], function(err) {
    if (err) return done(err);
    done(null);
  });
};

//---------------------------------------------------
// Get bid history
//---------------------------------------------------

// Retrieve all bids for an item, most recent first
exports.getBidHistory = (item_id, done) => {
  const sql = `
    SELECT 
      b.item_id, b.amount, b.timestamp, b.user_id,
      u.first_name, u.last_name
    FROM bids b
    JOIN users u ON b.user_id = u.user_id
    WHERE b.item_id = ?
    ORDER BY b.timestamp DESC
  `;
  db.all(sql, [item_id], (err, rows) => {
    if (err) return done(err);
    done(null, rows || []);
  });
};

//---------------------------------------------------
// Search items
//---------------------------------------------------

// Search items by keyword, status, and pagination
exports.searchItems = (q, status, user_id, limit, offset, done) => {
  let sql = `
    SELECT i.item_id, i.name, i.description, i.starting_bid, i.start_date, i.end_date,
           i.creator_id, u.first_name, u.last_name
    FROM items i
    JOIN users u ON i.creator_id = u.user_id
    WHERE (i.name LIKE ? OR i.description LIKE ?)
  `;
  const params = [`%${q}%`, `%${q}%`];

  if (status === "OPEN") {
    sql += " AND i.creator_id = ? AND i.end_date > ?";
    params.push(user_id, Date.now());
  } else if (status === "ARCHIVE") {
    sql += " AND i.creator_id = ? AND i.end_date <= ?";
    params.push(user_id, Date.now());
  } else if (status === "BID") {
    sql += `
      AND i.item_id IN (
        SELECT item_id FROM bids WHERE user_id = ?
      )
    `;
    params.push(user_id);
  } else {
    sql += " AND i.end_date > ?";
    params.push(Date.now());
  }

  sql += " ORDER BY i.end_date ASC LIMIT ? OFFSET ?";
  params.push(limit, offset);

  db.all(sql, params, (err, rows) => {
    if (err) return done(err);
    done(null, rows || []);
  });
};