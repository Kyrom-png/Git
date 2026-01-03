/*
 * Vencord, a Discord client mod
 * Copyright (c) 2024 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Devs } from "@utils/constants";
import definePlugin from "@utils/types";
import { findByPropsLazy } from "@webpack";
import { FluxDispatcher, React } from "@webpack/common";

const MessageStore = findByPropsLazy("getMessage", "getMessages");
const ChannelStore = findByPropsLazy("getChannel", "getDMFromUserId");

// Rule violation categories with severity and punishment
const RULE_VIOLATIONS = {
    // Zero-Tolerance - Instant Ban
    instantBan: {
        keywords: [
            "cp", "ceepee", "cheese pizza", // child-related content
            "764", "extortion group", // pedophilic groups
            "dox", "doxxing", "address leaked",
            "nuke threat", "server termination",
            "kys", "k ys", "kill yourself", "commit suicide",
            "psl tag", // after warning context
            "peptides buy", "peptides sell"
        ],
        severity: "INSTANT BAN",
        color: "#8B0000"
    },
    
    // High-Severity - Jail/Timeout
    highSeverity: {
        keywords: [
            "rape", "rape joke",
            "antisemitism", "antisemitic",
            "swastika", "nazi", "卐",
            "foids", "moids",
            "dm for role", "dm me for role"
        ],
        severity: "JAIL/TIMEOUT",
        punishments: {
            "rape": "10-hour jail",
            "antisemitism": "5-hour jail",
            "swastika": "5-hour jail",
            "nazi": "5-hour jail",
            "dm for role": "5-day jail",
            "foids": "2-hour timeout",
            "moids": "2-hour timeout"
        },
        color: "#FF4500"
    },
    
    // Medium-Severity - Warning
    mediumSeverity: {
        keywords: [
            "race bait", "race baiting",
            "@admin", "@mod", "@staff" // unnecessary pings context
        ],
        severity: "WARNING/STAFF ACTION",
        punishments: {
            "ping admin": "3-day jail",
            "race bait": "Warning"
        },
        color: "#FFA500"
    },
    
    // General monitoring
    monitoring: {
        keywords: [
            "source", // context-dependent
            "self promo", "check out my",
            "spam"
        ],
        severity: "REVIEW NEEDED",
        color: "#FFD700"
    }
};

let flaggedMessages = [];

function categorizeViolation(content, foundWords) {
    const lower = content.toLowerCase();
    
    for (const word of foundWords) {
        // Check instant ban violations
        if (RULE_VIOLATIONS.instantBan.keywords.some(k => k === word)) {
            return {
                category: "instantBan",
                severity: RULE_VIOLATIONS.instantBan.severity,
                color: RULE_VIOLATIONS.instantBan.color,
                punishment: "INSTANT BAN - NO APPEAL"
            };
        }
        
        // Check high severity violations
        if (RULE_VIOLATIONS.highSeverity.keywords.some(k => k === word)) {
            const punishment = RULE_VIOLATIONS.highSeverity.punishments[word] || "Jail/Timeout";
            return {
                category: "highSeverity",
                severity: RULE_VIOLATIONS.highSeverity.severity,
                color: RULE_VIOLATIONS.highSeverity.color,
                punishment
            };
        }
        
        // Check medium severity violations
        if (RULE_VIOLATIONS.mediumSeverity.keywords.some(k => k === word)) {
            const punishment = RULE_VIOLATIONS.mediumSeverity.punishments[word] || "Warning";
            return {
                category: "mediumSeverity",
                severity: RULE_VIOLATIONS.mediumSeverity.severity,
                color: RULE_VIOLATIONS.mediumSeverity.color,
                punishment
            };
        }
    }
    
    // Default to monitoring
    return {
        category: "monitoring",
        severity: RULE_VIOLATIONS.monitoring.severity,
        color: RULE_VIOLATIONS.monitoring.color,
        punishment: "Manual Review Required"
    };
}

function getAllKeywords() {
    return [
        ...RULE_VIOLATIONS.instantBan.keywords,
        ...RULE_VIOLATIONS.highSeverity.keywords,
        ...RULE_VIOLATIONS.mediumSeverity.keywords,
        ...RULE_VIOLATIONS.monitoring.keywords
    ];
}

function checkMessageForFlags(message) {
    if (!message || !message.content) return null;
    
    const content = message.content.toLowerCase();
    const allKeywords = getAllKeywords();
    const foundWords = allKeywords.filter(word => 
        content.includes(word.toLowerCase())
    );
    
    if (foundWords.length > 0) {
        const violation = categorizeViolation(content, foundWords);
        
        return {
            messageId: message.id,
            channelId: message.channel_id,
            author: message.author,
            content: message.content,
            timestamp: message.timestamp,
            flaggedWords: foundWords,
            ...violation
        };
    }
    
    return null;
}

function scanCurrentChannel(channelId) {
    const messages = MessageStore.getMessages(channelId);
    if (!messages || !messages._array) return;
    
    messages._array.forEach(msg => {
        const flagged = checkMessageForFlags(msg);
        if (flagged && !flaggedMessages.find(m => m.messageId === flagged.messageId)) {
            flaggedMessages.push(flagged);
        }
    });
}

function RulesPanel() {
    return React.createElement("div", {
        style: {
            padding: "20px",
            backgroundColor: "var(--background-secondary)",
            borderRadius: "8px",
            marginBottom: "20px",
            maxHeight: "400px",
            overflow: "auto"
        }
    }, [
        React.createElement("h2", { 
            key: "title",
            style: { marginBottom: "15px", color: "var(--text-normal)" }
        }, "📋 Server Rules & Guidelines"),
        
        React.createElement("div", { key: "rules" }, [
            React.createElement("h3", { 
                key: "zero-title",
                style: { color: "#8B0000", marginTop: "10px" }
            }, "⛔ Zero-Tolerance Violations - Instant Ban"),
            React.createElement("ul", { 
                key: "zero-list",
                style: { fontSize: "13px", lineHeight: "1.6" }
            }, [
                "Any child-related content",
                "NSFW/pornographic content",
                "Gore or extreme violence",
                "Doxxing or dox threats",
                "Promoting extortion/pedophilic groups (764, etc.)",
                "Self-harm threats or encouraging others",
                "Impersonation or fake evidence",
                "Disrespecting religious figures",
                "Illegal content or links"
            ].map((item, i) => 
                React.createElement("li", { key: i, style: { marginBottom: "5px" }}, item)
            )),
            
            React.createElement("h3", { 
                key: "high-title",
                style: { color: "#FF4500", marginTop: "15px" }
            }, "⚠️ High-Severity Violations"),
            React.createElement("ul", { 
                key: "high-list",
                style: { fontSize: "13px", lineHeight: "1.6" }
            }, [
                "Rape jokes - 10-hour jail",
                "Antisemitism - 5-hour jail",
                "Nazi symbolism - 5-hour jail",
                "Using terms 'Foids/Moids' - 2-hour timeout",
                "Spam - 3-hour jail"
            ].map((item, i) => 
                React.createElement("li", { key: i, style: { marginBottom: "5px" }}, item)
            )),
            
            React.createElement("h3", { 
                key: "med-title",
                style: { color: "#FFA500", marginTop: "15px" }
            }, "⚡ Medium-Severity Violations"),
            React.createElement("ul", { 
                key: "med-list",
                style: { fontSize: "13px", lineHeight: "1.6" }
            }, [
                "Unnecessary staff pings - 3-day jail",
                "Race baiting - Warning",
                "False reports - 3-hour timeout"
            ].map((item, i) => 
                React.createElement("li", { key: i, style: { marginBottom: "5px" }}, item)
            ))
        ])
    ]);
}

function FlaggedWordsPanel() {
    const [messages, setMessages] = React.useState([...flaggedMessages]);
    const [filter, setFilter] = React.useState("");
    const [severityFilter, setSeverityFilter] = React.useState("all");
    const [showRules, setShowRules] = React.useState(false);

    React.useEffect(() => {
        const interval = setInterval(() => {
            setMessages([...flaggedMessages]);
        }, 1000);
        
        return () => clearInterval(interval);
    }, []);

    let filteredMessages = messages;
    
    if (filter) {
        filteredMessages = filteredMessages.filter(m => 
            m.flaggedWords.some(w => w.includes(filter.toLowerCase())) ||
            m.content.toLowerCase().includes(filter.toLowerCase())
        );
    }
    
    if (severityFilter !== "all") {
        filteredMessages = filteredMessages.filter(m => m.category === severityFilter);
    }
    
    // Sort by severity
    const severityOrder = { instantBan: 0, highSeverity: 1, mediumSeverity: 2, monitoring: 3 };
    filteredMessages.sort((a, b) => severityOrder[a.category] - severityOrder[b.category]);

    return React.createElement("div", {
        style: {
            padding: "20px",
            backgroundColor: "var(--background-primary)",
            color: "var(--text-normal)",
            height: "100vh",
            overflow: "auto"
        }
    }, [
        React.createElement("h1", { 
            key: "title",
            style: { marginBottom: "10px" } 
        }, "🛡️ Rule Violation Monitor"),
        
        React.createElement("div", {
            key: "desc",
            style: { 
                marginBottom: "20px",
                padding: "12px",
                backgroundColor: "var(--background-secondary)",
                borderRadius: "4px",
                borderLeft: "4px solid var(--brand-experiment)"
            }
        }, [
            React.createElement("p", {
                key: "desc-text",
                style: { 
                    color: "var(--text-muted)",
                    fontSize: "14px",
                    margin: "0 0 8px 0"
                }
            }, "⚠️ This plugin only DETECTS and DISPLAYS violations for manual review by moderators."),
            React.createElement("p", {
                key: "desc-note",
                style: { 
                    color: "var(--text-warning)",
                    fontSize: "13px",
                    fontWeight: "bold",
                    margin: "0"
                }
            }, "NO AUTOMATIC PUNISHMENTS ARE APPLIED - All moderation actions must be taken manually by staff.")
        ]),

        React.createElement("button", {
            key: "toggle-rules",
            onClick: () => setShowRules(!showRules),
            style: {
                padding: "8px 16px",
                marginBottom: "15px",
                backgroundColor: "var(--brand-experiment)",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer"
            }
        }, showRules ? "Hide Rules" : "Show Rules & Guidelines"),

        showRules && React.createElement(RulesPanel, { key: "rules-panel" }),

        React.createElement("div", {
            key: "filters",
            style: { marginBottom: "20px" }
        }, [
            React.createElement("input", {
                key: "search",
                type: "text",
                placeholder: "Search messages or keywords...",
                value: filter,
                onChange: (e) => setFilter(e.target.value),
                style: {
                    width: "calc(100% - 200px)",
                    padding: "8px",
                    marginRight: "10px",
                    backgroundColor: "var(--background-secondary)",
                    color: "var(--text-normal)",
                    border: "1px solid var(--background-tertiary)",
                    borderRadius: "4px"
                }
            }),
            
            React.createElement("select", {
                key: "severity",
                value: severityFilter,
                onChange: (e) => setSeverityFilter(e.target.value),
                style: {
                    padding: "8px",
                    backgroundColor: "var(--background-secondary)",
                    color: "var(--text-normal)",
                    border: "1px solid var(--background-tertiary)",
                    borderRadius: "4px"
                }
            }, [
                React.createElement("option", { key: "all", value: "all" }, "All Severities"),
                React.createElement("option", { key: "instant", value: "instantBan" }, "⛔ Instant Ban"),
                React.createElement("option", { key: "high", value: "highSeverity" }, "⚠️ High Severity"),
                React.createElement("option", { key: "medium", value: "mediumSeverity" }, "⚡ Medium Severity"),
                React.createElement("option", { key: "monitor", value: "monitoring" }, "👁️ Monitoring")
            ])
        ]),

        React.createElement("div", {
            key: "stats",
            style: {
                display: "flex",
                gap: "10px",
                marginBottom: "20px",
                flexWrap: "wrap"
            }
        }, [
            React.createElement("div", {
                key: "total",
                style: {
                    padding: "10px 15px",
                    backgroundColor: "var(--background-secondary)",
                    borderRadius: "4px",
                    fontSize: "14px"
                }
            }, `Total: ${filteredMessages.length}`),
            
            React.createElement("div", {
                key: "instant",
                style: {
                    padding: "10px 15px",
                    backgroundColor: "#8B0000",
                    borderRadius: "4px",
                    fontSize: "14px"
                }
            }, `⛔ Instant Ban: ${messages.filter(m => m.category === "instantBan").length}`),
            
            React.createElement("div", {
                key: "high",
                style: {
                    padding: "10px 15px",
                    backgroundColor: "#FF4500",
                    borderRadius: "4px",
                    fontSize: "14px"
                }
            }, `⚠️ High: ${messages.filter(m => m.category === "highSeverity").length}`),
            
            React.createElement("div", {
                key: "medium",
                style: {
                    padding: "10px 15px",
                    backgroundColor: "#FFA500",
                    borderRadius: "4px",
                    fontSize: "14px",
                    color: "#000"
                }
            }, `⚡ Medium: ${messages.filter(m => m.category === "mediumSeverity").length}`)
        ]),

        React.createElement("button", {
            key: "clear",
            onClick: () => {
                flaggedMessages = [];
                setMessages([]);
            },
            style: {
                padding: "8px 16px",
                marginBottom: "20px",
                backgroundColor: "var(--button-danger-background)",
                color: "white",
                border: "none",
                borderRadius: "4px",
                cursor: "pointer"
            }
        }, "Clear All Violations"),

        React.createElement("div", { key: "messages" },
            filteredMessages.length === 0 
                ? React.createElement("p", {
                    style: { 
                        color: "var(--text-muted)",
                        textAlign: "center",
                        padding: "40px"
                    }
                  }, "No violations detected. Keep monitoring!")
                : filteredMessages.map((msg, idx) => 
                    React.createElement("div", {
                        key: msg.messageId,
                        style: {
                            padding: "15px",
                            marginBottom: "10px",
                            backgroundColor: "var(--background-secondary)",
                            borderRadius: "8px",
                            borderLeft: `4px solid ${msg.color}`
                        }
                    }, [
                        React.createElement("div", {
                            key: "header",
                            style: {
                                display: "flex",
                                justifyContent: "space-between",
                                marginBottom: "10px"
                            }
                        }, [
                            React.createElement("div", {
                                key: "author",
                                style: { fontWeight: "bold" }
                            }, `${msg.author?.username || "Unknown"} (${msg.author?.id || "N/A"})`),
                            
                            React.createElement("div", {
                                key: "time",
                                style: { 
                                    fontSize: "12px",
                                    color: "var(--text-muted)"
                                }
                            }, new Date(msg.timestamp).toLocaleString())
                        ]),
                        
                        React.createElement("div", {
                            key: "severity",
                            style: {
                                display: "inline-block",
                                padding: "4px 8px",
                                backgroundColor: msg.color,
                                borderRadius: "4px",
                                fontSize: "12px",
                                fontWeight: "bold",
                                marginBottom: "8px",
                                color: msg.category === "mediumSeverity" ? "#000" : "#fff"
                            }
                        }, msg.severity),
                        
                        React.createElement("div", {
                            key: "content",
                            style: { 
                                marginBottom: "8px",
                                wordBreak: "break-word",
                                padding: "8px",
                                backgroundColor: "var(--background-tertiary)",
                                borderRadius: "4px"
                            }
                        }, msg.content),
                        
                        React.createElement("div", {
                            key: "flags",
                            style: { 
                                fontSize: "12px",
                                color: "var(--text-danger)",
                                marginBottom: "5px"
                            }
                        }, `🚩 Flagged: ${msg.flaggedWords.join(", ")}`),
                        
                        React.createElement("div", {
                            key: "punishment",
                            style: { 
                                fontSize: "13px",
                                fontWeight: "bold",
                                color: msg.color
                            }
                        }, `⚖️ Suggested Action: ${msg.punishment}`)
                    ])
                  )
        )
    ]);
}

export default definePlugin({
    name: "RuleViolationMonitor",
    description: "Detects and displays server rule violations for manual moderator review (NO AUTO-PUNISHMENT)",
    authors: [Devs.Nobody],
    
    flux: {
        MESSAGE_CREATE({ message }) {
            const flagged = checkMessageForFlags(message);
            if (flagged) {
                flaggedMessages.push(flagged);
                // Keep only last 200 messages
                if (flaggedMessages.length > 200) {
                    flaggedMessages.shift();
                }
            }
        }
    },

    commands: [{
        name: "violations",
        description: "Open rule violation monitor with full guidelines",
        execute: () => {
            // Scan current channel
            const channelId = window.location.pathname.split("/").pop();
            if (channelId) {
                scanCurrentChannel(channelId);
            }

            // Open in a new window
            const win = window.open("", "Rule Violations Monitor", "width=900,height=700");
            if (win) {
                win.document.title = "Rule Violations Monitor";
                const root = win.document.createElement("div");
                win.document.body.appendChild(root);
                win.document.body.style.margin = "0";
                win.document.body.style.backgroundColor = "#2b2d31";
                
                const { createRoot } = require("react-dom/client");
                const reactRoot = createRoot(root);
                reactRoot.render(React.createElement(FlaggedWordsPanel));
            }
        }
    }]
});