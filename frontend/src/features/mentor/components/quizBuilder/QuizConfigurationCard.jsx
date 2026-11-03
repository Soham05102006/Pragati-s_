/**
 * QuizConfigurationCard — General quiz settings (name, description, schedule)
 */
export default function QuizConfigurationCard({ config, onUpdate }) {
  const inputStyle = {
    width: '100%', padding: '10px 14px', borderRadius: '8px',
    border: '1px solid #E5E7EB', fontSize: '14px', color: '#111827',
    outline: 'none', transition: 'border-color 0.2s', boxSizing: 'border-box',
  };

  return (
    <div style={{
      padding: '24px', borderRadius: '12px', border: '1px solid #E5E7EB',
      backgroundColor: '#FFFFFF',
    }}>
      <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#111827', margin: '0 0 20px 0' }}>
        Quiz Parameters
      </h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#111827', marginBottom: '6px' }}>
            Quiz name
          </label>
          <input
            type="text"
            value={config.name}
            onChange={e => onUpdate('name', e.target.value)}
            placeholder="Enter a quiz name"
            style={inputStyle}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#111827', marginBottom: '6px' }}>
            Description
          </label>
          <textarea
            value={config.description}
            onChange={e => onUpdate('description', e.target.value)}
            placeholder="Describe this quiz..."
            rows={3}
            style={{ ...inputStyle, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.5 }}
            onFocus={e => e.target.style.borderColor = '#2563EB'}
            onBlur={e => e.target.style.borderColor = '#E5E7EB'}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#111827', marginBottom: '6px' }}>
            Scheduled date and time
          </label>
          <input
            type="datetime-local"
            value={config.scheduledAt}
            onChange={e => onUpdate('scheduledAt', e.target.value)}
            required
            style={inputStyle}
          />
          <p style={{ fontSize: '12px', color: '#6B7280', margin: '6px 0 0' }}>
            Editing closes when this date and time arrives.
          </p>
        </div>
      </div>
    </div>
  );
}
