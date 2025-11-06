const db = require("../../database");

//---------------------------------------------------
// Get all questions for an item
//---------------------------------------------------

exports.getQuestionsByItem = (item_id, done) => {
  const sql = `
    SELECT q.question_id,
           q.question AS question_text,
           q.answer AS answer_text,
           q.asked_by AS user_id,
           u.first_name,
           u.last_name
    FROM questions q
    JOIN users u ON q.asked_by = u.user_id
    WHERE q.item_id = ?
    ORDER BY q.question_id DESC
  `;
  db.all(sql, [item_id], (err, rows) => {
    if (err) return done(err);
    done(null, rows || []);
  });
};

//---------------------------------------------------
// Ask a question
//---------------------------------------------------

exports.askQuestion = (item_id, user_id, question_text, done) => {
  const sql = `
    INSERT INTO questions (item_id, asked_by, question)
    VALUES (?, ?, ?)
  `;
  db.run(sql, [item_id, user_id, question_text], function(err) {
    if (err) return done(err);
    done(null, this.lastID);
  });
};

//---------------------------------------------------
// Answer a question
//---------------------------------------------------

exports.answerQuestion = (question_id, answer_text, done) => {
  const sql = `
    UPDATE questions
    SET answer = ?
    WHERE question_id = ?
  `;
  db.run(sql, [answer_text, question_id], function(err) {
    if (err) return done(err);
    done(null);
  });
};

//---------------------------------------------------
// Get item and creator for a question
//---------------------------------------------------

exports.getQuestionItemAndCreator = (question_id, done) => {
  const sql = `
    SELECT q.item_id, i.creator_id
    FROM questions q
    JOIN items i ON q.item_id = i.item_id
    WHERE q.question_id = ?
  `;
  db.get(sql, [question_id], (err, row) => {
    if (err) return done(err);
    done(null, row); // returns null if not found
  });
};