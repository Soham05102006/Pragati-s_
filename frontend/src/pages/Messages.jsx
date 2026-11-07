
import { useState } from 'react';
import toast from 'react-hot-toast';

const Messages = () => {
  const [recipient, setRecipient] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!recipient) {
      toast.error("Please select a recipient");
      return;
    }

    toast.success("Notification sent successfully!");
  };

  return (
    <div
      style={{
        background: "#f5f6fa",
        minHeight: "100vh",
        padding: "clamp(12px, 3vw, 30px)",
        boxSizing: "border-box",
      }}
    >
      {/* HEADER */}
      <div style={{ marginBottom: "25px" }}>
        <h1
          style={{
            fontSize: "clamp(22px, 3vw, 32px)",
            fontWeight: "700",
            color: "#0f172a",
            marginBottom: "8px",
          }}
        >
          Communication Center
        </h1>

        <p
          style={{
            color: "#6b7280",
            fontSize: "clamp(13px, 2vw, 16px)",
            margin: 0,
          }}
        >
          Send notifications and messages to candidates
        </p>
      </div>

      {/* MAIN CARD */}
      <div
        style={{
          background: "white",
          borderRadius: "18px",
          padding: "clamp(16px, 3vw, 30px)",
          boxShadow: "0 2px 10px rgba(0,0,0,0.08)",
          width: "100%",
          maxWidth: "100%",
          boxSizing: "border-box",
        }}
      >
        {/* RECIPIENTS */}
        <div style={{ marginBottom: "25px" }}>
          <label
            style={{
              fontWeight: "600",
              display: "block",
              marginBottom: "10px",
              color: "#111827",
            }}
          >
            Recipients
          </label>

          <select
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            style={{
              width: "100%",
              padding: "14px",
              borderRadius: "10px",
              border: "1px solid #d1d5db",
              fontSize: "16px",
              boxSizing: "border-box",
              background: "white",
              outlineColor: "#2563eb",
            }}
          >
            <option value="">Select a recipient...</option>
            <option value="all">All Candidates</option>
            <option value="shortlisted">Shortlisted Candidates</option>
            <option value="interview">Interview Scheduled</option>
            <option value="offer">Offer Accepted</option>
            <option value="custom">Custom Selection</option>
          </select>
        </div>

        {/* SEND VIA + TEMPLATE */}
        <div
          style={{
            display: "flex",
            gap: "25px",
            marginBottom: "25px",
            flexWrap: "wrap",
          }}
        >
          {/* SEND VIA */}
          <div
            style={{
              flex: "1 1 250px",
              minWidth: 0,
            }}
          >
            <label
              style={{
                fontWeight: "600",
                display: "block",
                marginBottom: "10px",
              }}
            >
              Send Via
            </label>

            <div
              style={{
                display: "flex",
                gap: "15px",
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <label>
                <input type="checkbox" defaultChecked /> Email
              </label>

              <label>
                <input type="checkbox" /> SMS
              </label>

              <label>
                <input type="checkbox" /> In-App
              </label>
            </div>
          </div>

          {/* TEMPLATE */}
          <div
            style={{
              flex: "1 1 250px",
              minWidth: 0,
            }}
          >
            <label
              style={{
                fontWeight: "600",
                display: "block",
                marginBottom: "10px",
              }}
            >
              Template
            </label>

            <select
              style={{
                width: "100%",
                padding: "14px",
                borderRadius: "10px",
                border: "1px solid #d1d5db",
                fontSize: "16px",
                boxSizing: "border-box",
                background: "white",
              }}
            >
              <option>Custom Message</option>
              <option>Interview Invitation</option>
              <option>Assessment Reminder</option>
              <option>Offer Letter</option>
              <option>Rejection Notice</option>
            </select>
          </div>
        </div>

        {/* SUBJECT */}
        <div style={{ marginBottom: "25px" }}>
          <label
            style={{
              fontWeight: "600",
              display: "block",
              marginBottom: "10px",
            }}
          >
            Subject
          </label>

          <input
            type="text"
            placeholder="Enter email subject..."
            style={{
              width: "100%",
              padding: "14px",
              borderRadius: "10px",
              border: "1px solid #d1d5db",
              fontSize: "16px",
              boxSizing: "border-box",
              outlineColor: "#2563eb",
            }}
          />
        </div>

        {/* MESSAGE */}
        <div style={{ marginBottom: "25px" }}>
          <label
            style={{
              fontWeight: "600",
              display: "block",
              marginBottom: "10px",
            }}
          >
            Message
          </label>

          {/* TOOLBAR */}
          <div
            style={{
              border: "1px solid #d1d5db",
              borderBottom: "none",
              padding: "12px",
              background: "#f9fafb",
              borderTopLeftRadius: "10px",
              borderTopRightRadius: "10px",
              display: "flex",
              gap: "18px",
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <span><b>B</b></span>
            <span><i>I</i></span>
            <span><u>U</u></span>
            <span>Link</span>
            <span>List</span>
          </div>

          <textarea
            rows="8"
            placeholder="Compose your message here..."
            style={{
              width: "100%",
              padding: "16px",
              border: "1px solid #d1d5db",
              borderBottomLeftRadius: "10px",
              borderBottomRightRadius: "10px",
              resize: "vertical",
              fontSize: "15px",
              boxSizing: "border-box",
              outlineColor: "#2563eb",
              fontFamily: "inherit",
            }}
          />

          <p
            style={{
              marginTop: "12px",
              color: "#9ca3af",
              fontSize: "clamp(12px, 2vw, 14px)",
              lineHeight: "1.6",
              overflowWrap: "break-word",
            }}
          >
            You can use the following placeholders:
            {" {candidate_name}, {position}, {interview_date}, {company_name}"}
          </p>
        </div>

        {/* BUTTON */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <button
            type="button"
            onClick={handleSubmit}
            style={{
              background: "#2563eb",
              color: "white",
              border: "none",
              padding: "14px 24px",
              borderRadius: "10px",
              fontSize: "16px",
              fontWeight: "600",
              cursor: "pointer",
              width: "auto",
              maxWidth: "100%",
            }}
          >
            Send Notification
          </button>
        </div>
      </div>
    </div>
  );
};

export default Messages;
