const express = require('express');
const authRoute = require('../modules/auth/auth.route');
const candidateRoute = require('../modules/candidate/candidate.route');
const cvRoute = require('../modules/cv/cv.route');
const recruiterRoute = require('../modules/recruiter/recruiter.route');
const companyRoute = require('../modules/company/company.route');
const companyPublicRoute = require('../modules/company/company.public.route');
const jobRoute = require('../modules/job/job.route');
const aiRoute = require('../modules/ai/ai.route');
const notificationRoute = require('../modules/notification/notification.route');
const applicationRoute = require('../modules/application/application.route');
const adminRoute = require('../modules/admin/admin.route');

const router = express.Router();

// Kiểm tra sống (deploy, giám sát): thêm status "ok", giữ các trường cũ của success()
router.get('/health', (req, res) => {
  return res.json({ status: 'ok', success: true, message: 'API is running', data: null });
});

router.use('/auth', authRoute);
router.use('/candidates', candidateRoute);
router.use('/cvs', cvRoute);
router.use('/recruiters', recruiterRoute);
router.use('/companies', companyRoute);
router.use('/company', companyPublicRoute);
router.use('/jobs', jobRoute);
router.use('/matching', aiRoute);
router.use('/notifications', notificationRoute);
router.use('/applications', applicationRoute);
router.use('/admin', adminRoute);

module.exports = router;
