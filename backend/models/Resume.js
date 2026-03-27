const mongoose = require('mongoose');

const resumeSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true },
  template: { type: String, required: true },
  data: {
    personal: {
      name: String, title: String, email: String, phone: String, location: String, linkedin: String, github: String, summary: String
    },
    education: [{ institution: String, degree: String, year: String, score: String }],
    skills: [String],
    projects: [{ title: String, description: String }],
    certificates: [{ title: String, issuer: String, date: String }]
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Resume', resumeSchema);
