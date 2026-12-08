const payments = require('../services/payment');
async function sandboxAdvance(req,res) { res.json(await payments.markSandboxAdvancePaid(req.params.id,req.user)); }
async function cashBalance(req,res) { res.json(await payments.recordCashBalance(req.params.id,req.user)); }
module.exports = { sandboxAdvance,cashBalance };
