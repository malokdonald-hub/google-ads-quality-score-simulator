/**
 * Expected Quality Score Simulator
 * Evaluates keyword‑ad relevance and landing page experience,
 * predicts a Quality Score, and sends an HTML report via email.
 */
function main() {
  var RECIPIENT = 'malokdonald@gmail.com';
  var simulator = new QualityScoreSimulator();
  simulator.run();

  var html = simulator.generateHtmlReport();
  MailApp.sendEmail({
    to: RECIPIENT,
    subject: '📊 Expected Quality Score Report: ' + AdsApp.currentAccount().getName(),
    htmlBody: html
  });
  Logger.log('Report sent to ' + RECIPIENT);
}

var QualityScoreSimulator = (function() {
  function QualityScoreSimulator() {
    this.keywordResults = [];  // { text, campaign, adGroup, expectedCtr, adRelevance, landingPageExp, totalScore, grade }
    this.totalKeywords = 0;
    this.pageFetchErrors = 0;
  }

  QualityScoreSimulator.prototype.run = function() {
    var self = this;
    var keywordIterator = AdsApp.keywords()
      .withCondition('Status = ENABLED')
      .withLimit(150) // safety limit
      .get();

    this.totalKeywords = keywordIterator.totalNumEntities();

    while (keywordIterator.hasNext()) {
      var kw = keywordIterator.next();
      self.evaluateKeyword(kw);
    }
  };

  QualityScoreSimulator.prototype.evaluateKeyword = function(kw) {
    var text = kw.getText().toLowerCase().trim();
    var campaignName = kw.getCampaign().getName();
    var adGroup = kw.getAdGroup();
    var adGroupName = adGroup.getName();

    // ----- Ad Relevance & Expected CTR -----
    var adHeadlines = [];
    var adDescriptions = [];
    var finalUrl = null;

    var adIterator = adGroup.ads().withCondition('Status = ENABLED').get();
    while (adIterator.hasNext()) {
      var ad = adIterator.next();
      // Collect headlines/descriptions for text ads and RSAs
      if (ad.isType() === 'RESPONSIVE_SEARCH_AD') {
        var hIter = ad.getHeadlines();
        while (hIter.hasNext()) adHeadlines.push(hIter.next().getText().toLowerCase());
        var dIter = ad.getDescriptions();
        while (dIter.hasNext()) adDescriptions.push(dIter.next().getText().toLowerCase());
      } else if (ad.getHeadline) {
        adHeadlines.push(ad.getHeadline().toLowerCase());
        if (ad.getDescription1) adDescriptions.push(ad.getDescription1().toLowerCase());
        if (ad.getDescription2) adDescriptions.push(ad.getDescription2().toLowerCase());
      }
      // Get landing page URL from first ad with valid final URL
      if (!finalUrl) {
        try {
          var url = ad.urls().getFinalUrl();
          if (url && url.trim() !== '') finalUrl = url.trim();
        } catch (e) {}
      }
    }

    // Check keyword presence in headlines / descriptions
    var inHeadline = adHeadlines.some(function(h) { return h.indexOf(text) !== -1; });
    var inDescription = adDescriptions.some(function(d) { return d.indexOf(text) !== -1; });

    var expectedCtr = 'Low';
    var adRelevance = 'Low';
    if (inHeadline) {
      expectedCtr = 'High';
      adRelevance = 'High';
    } else if (inDescription) {
      expectedCtr = 'Medium';
      adRelevance = 'Medium';
    }

    // ----- Landing Page Experience -----
    var landingPageExp = 'Unknown';
    if (finalUrl) {
      try {
        var response = UrlFetchApp.fetch(finalUrl, {
          muteHttpExceptions: true,
          followRedirects: true,
          validateHttpsCertificates: false
        });
        var code = response.getResponseCode();
        if (code === 200) {
          var pageContent = response.getContentText();
          // Extract title and first H1
          var titleMatch = pageContent.match(/<title>([^<]*)<\/title>/i);
          var h1Match = pageContent.match(/<h1[^>]*>([^<]*)<\/h1>/i);
          var titleText = titleMatch ? titleMatch[1].toLowerCase() : '';
          var h1Text = h1Match ? h1Match[1].toLowerCase() : '';

          if (titleText.indexOf(text) !== -1) {
            landingPageExp = 'High';
          } else if (h1Text.indexOf(text) !== -1) {
            landingPageExp = 'Medium';
          } else {
            landingPageExp = 'Low';
          }
        } else {
          this.pageFetchErrors++;
          landingPageExp = 'Error (HTTP ' + code + ')';
        }
      } catch (e) {
        this.pageFetchErrors++;
        landingPageExp = 'Error (network)';
      }
    } else {
      landingPageExp = 'No URL';
    }

    // ----- Overall Score -----
    var scoreMap = { 'High': 3, 'Medium': 2, 'Low': 1 };
    var ctrScore = scoreMap[expectedCtr] || 1;
    var relScore = scoreMap[adRelevance] || 1;
    var lpScore = (landingPageExp === 'High') ? 3 : (landingPageExp === 'Medium') ? 2 : (landingPageExp === 'Low') ? 1 : 0;
    var totalScore = ctrScore + relScore + (lpScore > 0 ? lpScore : 0); // max 9, min 2 (if lpScore=0 -> unknown)
    var maxPossible = lpScore > 0 ? 9 : 6;

    var grade = '';
    if (lpScore === 0) {
      grade = 'Incomplete (no landing page data)';
    } else if (totalScore >= 8) {
      grade = 'Excellent';
    } else if (totalScore >= 6) {
      grade = 'Good';
    } else if (totalScore >= 4) {
      grade = 'Fair';
    } else {
      grade = 'Poor';
    }

    this.keywordResults.push({
      text: kw.getText(),
      campaign: campaignName,
      adGroup: adGroupName,
      expectedCtr: expectedCtr,
      adRelevance: adRelevance,
      landingPageExp: landingPageExp,
      totalScore: totalScore,
      grade: grade
    });
  };

  QualityScoreSimulator.prototype.generateHtmlReport = function() {
    var account = AdsApp.currentAccount();
    var date = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    var html = '<html><head><meta charset="utf-8"></head><body style="font-family: Arial, sans-serif;">';
    html += '<h1 style="color: #4285F4;">📊 Expected Quality Score Simulator</h1>';
    html += '<p>Account: <b>' + account.getName() + '</b><br>Date: ' + date + '</p>';

    if (this.keywordResults.length === 0) {
      html += '<p>No active keywords found in the account. The account may be empty.</p>';
    } else {
      html += '<p>Keywords analyzed: <b>' + this.keywordResults.length + '</b></p>';
      if (this.pageFetchErrors > 0) {
        html += '<p><small>⚠️ Could not fetch some landing pages (' + this.pageFetchErrors + ' errors).</small></p>';
      }

      html += '<h2>Simulated Quality Score Table</h2>';
      html += '<table border="1" cellpadding="5" cellspacing="0" style="border-collapse:collapse; width:100%;">';
      html += '<tr style="background-color:#ddd;"><th>Keyword</th><th>Campaign</th><th>Ad Group</th><th>Exp. CTR</th><th>Ad Relevance</th><th>Landing Page Exp.</th><th>Total Score</th><th>Predicted QS</th></tr>';

      for (var i = 0; i < this.keywordResults.length; i++) {
        var r = this.keywordResults[i];
        var gradeColor = '';
        if (r.grade === 'Excellent') gradeColor = 'background-color:#d4edda;';
        else if (r.grade === 'Good') gradeColor = 'background-color:#e6f4ea;';
        else if (r.grade === 'Fair') gradeColor = 'background-color:#fff3cd;';
        else if (r.grade === 'Poor') gradeColor = 'background-color:#f8d7da;';
        else gradeColor = 'background-color:#f0f0f0;'; // incomplete

        html += '<tr style="' + gradeColor + '">';
        html += '<td>' + r.text + '</td>';
        html += '<td>' + r.campaign + '</td>';
        html += '<td>' + r.adGroup + '</td>';
        html += '<td>' + r.expectedCtr + '</td>';
        html += '<td>' + r.adRelevance + '</td>';
        html += '<td>' + r.landingPageExp + '</td>';
        html += '<td>' + r.totalScore + '/9</td>';
        html += '<td><b>' + r.grade + '</b></td>';
        html += '</tr>';
      }
      html += '</table>';
    }

    html += '<hr><p style="color:#666; font-size:12px;">Generated by Expected Quality Score Simulator (heuristic, not official).</p>';
    html += '</body></html>';
    return html;
  };

  return QualityScoreSimulator;
})();
