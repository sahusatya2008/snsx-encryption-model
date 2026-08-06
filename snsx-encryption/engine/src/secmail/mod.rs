use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmailMessage {
    pub id: String,
    pub from: String,
    pub to: Vec<String>,
    pub subject: String,
    pub body_text: String,
    pub body_html: String,
    pub headers: Vec<EmailHeader>,
    pub attachments: Vec<EmailAttachment>,
    pub received_date: String,
    pub message_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmailHeader {
    pub name: String,
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmailAttachment {
    pub filename: String,
    pub mime_type: String,
    pub size: usize,
    pub content_base64: String,
    pub sha256: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmailSecurityReport {
    pub email_id: String,
    pub subject: String,
    pub overall_score: f64,
    pub threat_level: ThreatLevel,
    pub spf_result: AuthResult,
    pub dkim_result: AuthResult,
    pub dmarc_result: AuthResult,
    pub link_analysis: Vec<LinkAnalysis>,
    pub attachment_analysis: Vec<AttachmentAnalysis>,
    pub header_anomalies: Vec<String>,
    pub phishing_indicators: Vec<PhishingIndicator>,
    pub sender_reputation: SenderReputation,
    pub body_analysis: BodyAnalysis,
    pub network_analysis: NetworkAnalysis,
    pub recommendations: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ThreatLevel {
    Safe,
    Low,
    Medium,
    High,
    Critical,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum AuthResult {
    Pass,
    Fail,
    Neutral,
    None,
    TempError,
    PermError,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinkAnalysis {
    pub url: String,
    pub domain: String,
    pub is_suspicious: bool,
    pub is_known_phishing: bool,
    pub redirects_to: Option<String>,
    pub risk_score: f64,
    pub reasons: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttachmentAnalysis {
    pub filename: String,
    pub mime_type: String,
    pub size: usize,
    pub sha256: String,
    pub is_suspicious: bool,
    pub risk_score: f64,
    pub detected_issues: Vec<String>,
    pub file_type_risks: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PhishingIndicator {
    pub indicator_type: String,
    pub severity: ThreatLevel,
    pub details: String,
    pub location: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SenderReputation {
    pub domain: String,
    pub domain_age_days: Option<u64>,
    pub is_known_sender: bool,
    pub is_spam_domain: bool,
    pub sender_name_mismatch: bool,
    pub spoofed_display_name: bool,
    pub reputation_score: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BodyAnalysis {
    pub contains_suspicious_keywords: bool,
    pub urgency_tactics: bool,
    pub request_for_credentials: bool,
    pub request_for_money: bool,
    pub suspicious_encoding: bool,
    pub contains_macro: bool,
    pub suspicious_script_tags: bool,
    pub body_risk_score: f64,
    pub keyword_matches: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NetworkAnalysis {
    pub sending_ip_reputation: f64,
    pub reverse_dns_match: bool,
    pub helo_ehlo_anomaly: bool,
    pub routing_anomalies: Vec<String>,
    pub hop_count: u32,
    pub trusted_path: bool,
}

const SUSPICIOUS_KEYWORDS: &[&str] = &[
    "urgent", "immediately", "password expired", "account suspended",
    "verify your account", "click here", "update your information",
    "bank transfer", "wire money", "western union", "gift card",
    "inheritance", "lottery winner", "prize money", "tax refund",
    "social security", "credit card", "login credentials",
    "confirm your identity", "unusual activity", "security alert",
    "limited time", "act now", "provide your", "ssn", "pin code",
    "cryptocurrency", "bitcoin", "payment required",
];

const PHISHING_DOMAINS: &[&str] = &[
    "secure-", "account-", "verify-", "login-", "update-",
    "banking-", "paypal-", "amazon-", "apple-", "google-",
    "microsoft-", "netflix-", "facebook-", "instagram-",
];

fn extract_domain(email_or_url: &str) -> String {
    if email_or_url.contains('@') {
        email_or_url.split('@').nth(1).unwrap_or("").to_lowercase()
    } else if email_or_url.starts_with("http") {
        let without_proto = email_or_url
            .trim_start_matches("https://")
            .trim_start_matches("http://");
        without_proto.split('/').next().unwrap_or("").to_lowercase()
    } else {
        email_or_url.to_lowercase()
    }
}

fn is_suspicious_domain(domain: &str) -> bool {
    let lower = domain.to_lowercase();
    
    for keyword in PHISHING_DOMAINS {
        if lower.contains(keyword) {
            return true;
        }
    }
    
    let suspicious_tlds = [".tk", ".ml", ".ga", ".cf", ".gq", ".xyz", ".top", ".work", ".date", ".men"];
    for tld in &suspicious_tlds {
        if lower.ends_with(tld) {
            return true;
        }
    }
    
    let hyphen_count = lower.matches('-').count();
    if hyphen_count > 3 {
        return true;
    }
    false
}

fn extract_urls(text: &str) -> Vec<String> {
    let mut urls = Vec::new();
    
    for word in text.split_whitespace() {
        if word.starts_with("http://") || word.starts_with("https://") {
            urls.push(word.trim_end_matches(&['.', ',', '!', '?', ';', ':', ')', ']', '}'][..]).to_string());
        }
    }
    urls
}

fn check_spf(header_value: &str) -> AuthResult {
    let lower = header_value.to_lowercase();
    if lower.contains("pass") { AuthResult::Pass }
    else if lower.contains("fail") || lower.contains("hardfail") { AuthResult::Fail }
    else if lower.contains("softfail") || lower.contains("neutral") { AuthResult::Neutral }
    else if lower.contains("temperror") { AuthResult::TempError }
    else if lower.contains("permerror") { AuthResult::PermError }
    else { AuthResult::None }
}

fn check_dkim(header_value: &str) -> AuthResult {
    let lower = header_value.to_lowercase();
    if lower.contains("pass") { AuthResult::Pass }
    else if lower.contains("fail") { AuthResult::Fail }
    else if lower.contains("neutral") { AuthResult::Neutral }
    else if lower.contains("none") { AuthResult::None }
    else { AuthResult::None }
}

fn check_dmarc(header_value: &str) -> AuthResult {
    let lower = header_value.to_lowercase();
    if lower.contains("pass") { AuthResult::Pass }
    else if lower.contains("fail") || lower.contains("reject") || lower.contains("quarantine") { 
        if lower.contains("fail") { AuthResult::Fail }
        else { AuthResult::Neutral }
    }
    else if lower.contains("none") { AuthResult::None }
    else { AuthResult::None }
}

fn analyze_body(body_text: &str, body_html: &str) -> BodyAnalysis {
    let combined = format!("{} {}", body_text, body_html);
    let lower = combined.to_lowercase();

    let keyword_matches: Vec<String> = SUSPICIOUS_KEYWORDS
        .iter()
        .filter(|k| lower.contains(*k))
        .map(|k| k.to_string())
        .collect();

    let urgency_tactics = lower.contains("urgent") || lower.contains("immediately")
        || lower.contains("as soon as possible") || lower.contains("time sensitive");

    let request_for_credentials = lower.contains("password") || lower.contains("username")
        || lower.contains("login") || lower.contains("sign in")
        || lower.contains("verify your account");

    let request_for_money = lower.contains("wire transfer") || lower.contains("western union")
        || lower.contains("gift card") || lower.contains("money gram")
        || lower.contains("bitcoin") || lower.contains("cryptocurrency")
        || lower.contains("bank account") || lower.contains("routing number");

    let suspicious_encoding = combined.contains("=") && combined.contains("?") 
        && (combined.contains("base64") || lower.contains("quoted-printable"));

    let contains_macro = lower.contains("macro") || lower.contains("vba")
        || lower.contains("enable content") || lower.contains("enable editing");

    let suspicious_script_tags = body_html.contains("<script") || body_html.contains("javascript:")
        || body_html.contains("onclick=") || body_html.contains("onload=");

    let contains_suspicious_keywords = !keyword_matches.is_empty();
    let mut body_risk_score: f64 = 0.0;

    if contains_suspicious_keywords { body_risk_score += 30.0; }
    if urgency_tactics { body_risk_score += 15.0; }
    if request_for_credentials { body_risk_score += 25.0; }
    if request_for_money { body_risk_score += 35.0; }
    if suspicious_encoding { body_risk_score += 10.0; }
    if contains_macro { body_risk_score += 20.0; }
    if suspicious_script_tags { body_risk_score += 40.0; }

    body_risk_score = body_risk_score.min(100.0);

    BodyAnalysis {
        contains_suspicious_keywords,
        urgency_tactics,
        request_for_credentials,
        request_for_money,
        suspicious_encoding,
        contains_macro,
        suspicious_script_tags,
        body_risk_score,
        keyword_matches,
    }
}

fn analyze_links(body_text: &str, body_html: &str) -> Vec<LinkAnalysis> {
    let combined = format!("{} {}", body_text, body_html);
    let urls = extract_urls(&combined);
    let mut results = Vec::new();

    for url in urls {
        let domain = extract_domain(&url);
        let is_suspicious = is_suspicious_domain(&domain);
        let mut reasons = Vec::new();

        if is_suspicious {
            reasons.push("Suspicious domain pattern detected".to_string());
        }

        if domain.matches(|c: char| c.is_ascii_digit() || c == '.').count() == domain.len()
            && domain.matches('.').count() == 3
        {
            reasons.push("URL uses raw IP address instead of domain name".to_string());
        }

        let shorteners = ["bit.ly", "tinyurl", "goo.gl", "t.co", "ow.ly", "is.gd", "buff.ly"];
        for shortener in &shorteners {
            if domain.contains(shortener) {
                reasons.push(format!("URL uses link shortener: {}", shortener));
                break;
            }
        }

        if url.contains(":") && url.split(':').last().unwrap_or("").parse::<u16>().is_ok() {
            let port_str = url.split(':').last().unwrap_or("");
            if let Ok(port) = port_str.split('/').next().unwrap_or("").parse::<u16>() {
                if port != 80 && port != 443 && port != 8080 {
                    reasons.push(format!("Unusual port in URL: {}", port));
                }
            }
        }

        let risk_score = if is_suspicious { 60.0 + reasons.len() as f64 * 10.0 }
            else if !reasons.is_empty() { 30.0 + reasons.len() as f64 * 5.0 }
            else { 5.0 };

        results.push(LinkAnalysis {
            url,
            domain,
            is_suspicious,
            is_known_phishing: is_suspicious,
            redirects_to: None,
            risk_score: risk_score.min(100.0),
            reasons,
        });
    }

    results
}

fn analyze_attachments(attachments: &[EmailAttachment]) -> Vec<AttachmentAnalysis> {
    let mut results = Vec::new();

    for att in attachments {
        let mut issues = Vec::new();
        let mut file_risks = Vec::new();
        let mut risk_score: f64 = 0.0;

        let ext = att.filename.rsplit('.').next().unwrap_or("").to_lowercase();
        match ext.as_str() {
            "exe" | "msi" | "bat" | "cmd" | "ps1" | "vbs" | "scr" | "jar" => {
                file_risks.push(format!("Executable file type: .{}", ext));
                risk_score += 80.0;
            }
            "doc" | "docm" | "xls" | "xlsm" | "ppt" | "pptm" => {
                file_risks.push(format!("Office file with possible macros: .{}", ext));
                risk_score += 50.0;
            }
            "zip" | "rar" | "7z" | "tar" | "gz" => {
                file_risks.push("Compressed archive — may contain malicious files".to_string());
                risk_score += 40.0;
            }
            "pdf" => {
                file_risks.push("PDF files may contain embedded scripts or exploits".to_string());
                risk_score += 20.0;
            }
            "js" | "vbs" | "hta" | "wsf" => {
                file_risks.push(format!("Script file: .{}", ext));
                risk_score += 70.0;
            }
            "html" | "htm" | "svg" => {
                file_risks.push("HTML/SVG may contain phishing forms or scripts".to_string());
                risk_score += 30.0;
            }
            "lnk" => {
                file_risks.push("Shortcut file — may point to malicious executable".to_string());
                risk_score += 65.0;
            }
            _ => {}
        }

        if att.size == 0 {
            issues.push("Empty attachment".to_string());
        }
        if att.size > 10_000_000 {
            issues.push("Suspiciously large file (>10MB)".to_string());
            risk_score += 10.0;
        }

        let mime_lower = att.mime_type.to_lowercase();
        if ext == "pdf" && !mime_lower.contains("pdf") {
            issues.push("File extension (.pdf) does not match MIME type".to_string());
            risk_score += 30.0;
        }
        if (ext == "doc" || ext == "docx") && !mime_lower.contains("word") {
            issues.push("File extension (.doc/.docx) does not match MIME type".to_string());
            risk_score += 30.0;
        }

        let is_suspicious = risk_score >= 50.0 || !issues.is_empty();

        results.push(AttachmentAnalysis {
            filename: att.filename.clone(),
            mime_type: att.mime_type.clone(),
            size: att.size,
            sha256: att.sha256.clone(),
            is_suspicious,
            risk_score: risk_score.min(100.0),
            detected_issues: issues,
            file_type_risks: file_risks,
        });
    }

    results
}

fn analyze_headers(headers: &[EmailHeader], from: &str) -> (AuthResult, AuthResult, AuthResult, Vec<String>, SenderReputation, NetworkAnalysis) {
    let mut spf = AuthResult::None;
    let mut dkim = AuthResult::None;
    let mut dmarc = AuthResult::None;
    let mut anomalies = Vec::new();
    let mut hop_count = 0;

    for h in headers {
        match h.name.to_lowercase().as_str() {
            "received-spf" => spf = check_spf(&h.value),
            "dkim-signature" => dkim = check_dkim(&h.value),
            "dmarc" | "dmarc-result" => dmarc = check_dmarc(&h.value),
            "received" => hop_count += 1,
            "reply-to" => {
                let reply_domain = extract_domain(&h.value);
                let from_domain = extract_domain(from);
                if !reply_domain.is_empty() && reply_domain != from_domain {
                    anomalies.push(format!(
                        "Reply-To domain '{}' differs from From domain '{}' — possible email hijacking",
                        reply_domain, from_domain
                    ));
                }
            }
            "return-path" => {
                let return_domain = extract_domain(&h.value);
                let from_domain = extract_domain(from);
                if !return_domain.is_empty() && return_domain != from_domain {
                    anomalies.push(format!(
                        "Return-Path domain '{}' differs from From domain '{}' — possible spoofing",
                        return_domain, from_domain
                    ));
                }
            }
            "x-ms-exchange-organization-authas" => {
                if !h.value.to_lowercase().contains("internal") {
                    anomalies.push("External sender authentication header detected".to_string());
                }
            }
            "x-ms-phishing-confidence" | "x-phish" | "x-phishing" => {
                if h.value.to_lowercase().contains("high") || h.value.contains("1") {
                    anomalies.push(format!("Anti-phishing header indicates threat: {}", h.value));
                }
            }
            _ => {}
        }
    }

    let from_domain = extract_domain(from);
    let sender_name_mismatch = from.contains('<') && from.contains('>') && {
        let display = from.split('<').next().unwrap_or("");
        let addr = from.split('<').nth(1).unwrap_or("").split('>').next().unwrap_or("");
        !display.trim().is_empty() && !addr.to_lowercase().contains(&display.trim().to_lowercase())
    };

    let spoofed_display_name = sender_name_mismatch;

    let sender_reputation = SenderReputation {
        domain: from_domain.clone(),
        domain_age_days: None,
        is_known_sender: false,
        is_spam_domain: is_suspicious_domain(&from_domain),
        sender_name_mismatch,
        spoofed_display_name,
        reputation_score: if is_suspicious_domain(&from_domain) { 20.0 } else { 70.0 },
    };

    let network_analysis = NetworkAnalysis {
        sending_ip_reputation: 50.0,
        reverse_dns_match: matches!(spf, AuthResult::Pass),
        helo_ehlo_anomaly: false,
        routing_anomalies: Vec::new(),
        hop_count,
        trusted_path: matches!(spf, AuthResult::Pass) && matches!(dkim, AuthResult::Pass),
    };

    (spf, dkim, dmarc, anomalies, sender_reputation, network_analysis)
}

fn determine_threat_level(score: f64) -> ThreatLevel {
    if score >= 80.0 { ThreatLevel::Critical }
    else if score >= 60.0 { ThreatLevel::High }
    else if score >= 35.0 { ThreatLevel::Medium }
    else if score >= 15.0 { ThreatLevel::Low }
    else { ThreatLevel::Safe }
}

fn generate_recommendations(
    score: f64,
    body: &BodyAnalysis,
    links: &[LinkAnalysis],
    attachments: &[AttachmentAnalysis],
    spf: &AuthResult,
    sender: &SenderReputation,
) -> Vec<String> {
    let mut recs = Vec::new();

    if score >= 60.0 {
        recs.push("⚠️ This email has a high threat score. Do not click any links or open attachments.".to_string());
        recs.push("Report this email as phishing immediately.".to_string());
    }

    if body.request_for_credentials {
        recs.push("This email asks for login credentials. Legitimate companies never ask for passwords via email.".to_string());
    }
    if body.request_for_money {
        recs.push("This email contains requests for money transfer. Verify independently before sending any funds.".to_string());
    }

    let suspicious_links: Vec<_> = links.iter().filter(|l| l.is_suspicious).collect();
    if !suspicious_links.is_empty() {
        recs.push(format!("Contains {} suspicious link(s). Hover before clicking to verify the real URL.", suspicious_links.len()));
    }

    let dangerous_attachments: Vec<_> = attachments.iter().filter(|a| a.risk_score >= 50.0).collect();
    if !dangerous_attachments.is_empty() {
        recs.push(format!("Contains {} dangerous attachment(s). Do not download or open.", dangerous_attachments.len()));
    }

    if matches!(spf, AuthResult::Fail) {
        recs.push("SPF authentication FAILED — sender domain may be spoofed.".to_string());
    }
    if sender.spoofed_display_name {
        recs.push("Sender display name appears to be spoofed. Check the actual email address carefully.".to_string());
    }

    if recs.is_empty() && score < 15.0 {
        recs.push("✅ This email appears safe. No security issues detected.".to_string());
    }

    recs
}

fn generate_phishing_indicators(
    body: &BodyAnalysis,
    links: &[LinkAnalysis],
    spf: &AuthResult,
    dkim: &AuthResult,
) -> Vec<PhishingIndicator> {
    let mut indicators = Vec::new();

    if body.urgency_tactics {
        indicators.push(PhishingIndicator {
            indicator_type: "Urgency/Scare Tactics".to_string(),
            severity: ThreatLevel::Medium,
            details: "Email uses urgent language to pressure you into acting quickly".to_string(),
            location: "Body text".to_string(),
        });
    }

    if body.request_for_credentials {
        indicators.push(PhishingIndicator {
            indicator_type: "Credential Harvesting".to_string(),
            severity: ThreatLevel::High,
            details: "Email attempts to collect login credentials or personal information".to_string(),
            location: "Body text".to_string(),
        });
    }

    for link in links {
        if link.is_suspicious {
            indicators.push(PhishingIndicator {
                indicator_type: "Suspicious Link".to_string(),
                severity: if link.risk_score >= 70.0 { ThreatLevel::High } else { ThreatLevel::Medium },
                details: format!("Link to suspicious domain: {}", link.domain),
                location: format!("URL: {}", link.url),
            });
        }
    }

    if matches!(spf, AuthResult::Fail) {
        indicators.push(PhishingIndicator {
            indicator_type: "SPF Authentication Failure".to_string(),
            severity: ThreatLevel::High,
            details: "Sender's domain SPF record failed verification — email may be forged".to_string(),
            location: "Received-SPF header".to_string(),
        });
    }

    indicators
}

pub fn analyze_email(email: &EmailMessage) -> EmailSecurityReport {
    
    let (spf_result, dkim_result, dmarc_result, header_anomalies, sender_reputation, network_analysis) =
        analyze_headers(&email.headers, &email.from);

    let body_analysis = analyze_body(&email.body_text, &email.body_html);

    let link_analysis = analyze_links(&email.body_text, &email.body_html);

    let attachment_analysis = analyze_attachments(&email.attachments);

    let mut overall_score = 0.0;

    overall_score += match spf_result {
        AuthResult::Fail | AuthResult::PermError => 25.0,
        AuthResult::TempError => 10.0,
        _ => 0.0,
    };
    overall_score += match dkim_result {
        AuthResult::Fail => 25.0,
        AuthResult::TempError => 10.0,
        _ => 0.0,
    };
    overall_score += match dmarc_result {
        AuthResult::Fail => 20.0,
        AuthResult::TempError => 10.0,
        _ => 0.0,
    };

    overall_score += body_analysis.body_risk_score * 0.3;

    for link in &link_analysis {
        overall_score += link.risk_score * 0.15;
    }

    for att in &attachment_analysis {
        overall_score += att.risk_score * 0.2;
    }

    overall_score += (100.0 - sender_reputation.reputation_score) * 0.2;

    overall_score += header_anomalies.len() as f64 * 10.0;

    overall_score = overall_score.min(100.0);

    let threat_level = determine_threat_level(overall_score);
    let phishing_indicators = generate_phishing_indicators(&body_analysis, &link_analysis, &spf_result, &dkim_result);
    let recommendations = generate_recommendations(
        overall_score, &body_analysis, &link_analysis, &attachment_analysis,
        &spf_result, &sender_reputation,
    );

    EmailSecurityReport {
        email_id: email.id.clone(),
        subject: email.subject.clone(),
        overall_score,
        threat_level,
        spf_result,
        dkim_result,
        dmarc_result,
        link_analysis,
        attachment_analysis,
        header_anomalies,
        phishing_indicators,
        sender_reputation,
        body_analysis,
        network_analysis,
        recommendations,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_safe_email() {
        let email = EmailMessage {
            id: "1".to_string(),
            from: "friend@example.com".to_string(),
            to: vec!["me@example.com".to_string()],
            subject: "Hello".to_string(),
            body_text: "How are you? Let's meet for lunch.".to_string(),
            body_html: "".to_string(),
            headers: vec![
                EmailHeader { name: "Received-SPF".to_string(), value: "pass".to_string() },
                EmailHeader { name: "DKIM-Signature".to_string(), value: "v=1; a=rsa-sha256; c=relaxed/relaxed; d=example.com; s=selector1; h=from:to:subject:date:message-id; bh=abc123; b=def456".to_string() },
            ],
            attachments: vec![],
            received_date: "2024-01-01T00:00:00Z".to_string(),
            message_id: "<abc@example.com>".to_string(),
        };

        let report = analyze_email(&email);
        assert!(matches!(report.threat_level, ThreatLevel::Safe));
        assert!(report.overall_score < 15.0);
    }

    #[test]
    fn test_phishing_email() {
        let email = EmailMessage {
            id: "2".to_string(),
            from: "\"Bank Security\" <security@secure-bank-verify.tk>".to_string(),
            to: vec!["victim@example.com".to_string()],
            subject: "URGENT: Your account has been compromised".to_string(),
            body_text: "Dear customer, Your account has been compromised. Click here immediately to verify your login credentials: http://secure-bank-verify.tk/login. Failure to do so within 24 hours will result in account suspension.".to_string(),
            body_html: "<a href='http://secure-bank-verify.tk/login'>Click here to verify</a>".to_string(),
            headers: vec![
                EmailHeader { name: "Received-SPF".to_string(), value: "fail (domain does not designate 1.2.3.4 as permitted sender)".to_string() },
                EmailHeader { name: "Reply-To".to_string(), value: "hacker@evil.com".to_string() },
            ],
            attachments: vec![
                EmailAttachment {
                    filename: "invoice.exe".to_string(),
                    mime_type: "application/x-msdownload".to_string(),
                    size: 250000,
                    content_base64: "".to_string(),
                    sha256: "abc123".to_string(),
                },
            ],
            received_date: "2024-01-01T00:00:00Z".to_string(),
            message_id: "<scam@phish.tk>".to_string(),
        };

        let report = analyze_email(&email);
        assert!(matches!(report.threat_level, ThreatLevel::High | ThreatLevel::Critical));
        assert!(report.overall_score >= 60.0);
        assert!(matches!(report.spf_result, AuthResult::Fail));
        assert!(!report.link_analysis.is_empty());
        assert!(report.link_analysis[0].is_suspicious);
        assert!(!report.attachment_analysis.is_empty());
        assert!(report.attachment_analysis[0].is_suspicious);
        assert!(report.body_analysis.urgency_tactics);
        assert!(report.body_analysis.request_for_credentials);
    }
}
