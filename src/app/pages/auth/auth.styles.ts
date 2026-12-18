export const AUTH_PAGE_STYLES = `
  .auth-section {
    padding: 60px 0 40px;
  }

  .auth-single {
    max-width: 540px;
    margin: 0 auto;
  }

  .auth-card {
    padding: 32px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .auth-card h2 {
    font-size: 32px;
  }

  .auth-form {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .role-selector {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .role-pill {
    padding: 11px 16px;
    border-radius: 8px;
    border: 1px solid var(--light-grey);
    background: var(--white-grey);
    color: var(--dark-gray);
    font-size: 16px;
    font-weight: 500;
    cursor: pointer;
    transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
  }

  .role-pill.is-active {
    background: var(--primary);
    border-color: var(--primary);
    color: var(--white);
  }

  .field-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .field-group input {
    width: 100%;
    height: 48px;
    padding: 10px 16px;
    border: 1px solid var(--grey);
    border-radius: 8px;
    font-size: 17px;
    color: var(--black);
    background: var(--white);
    outline: none;
    transition: border-color 0.2s ease;
  }

  .field-group input::placeholder {
    color: var(--grey);
  }

  .field-group input:focus {
    border-color: var(--primary);
  }

  .field-group input.is-invalid {
    border-color: var(--red);
  }

  .password-wrap {
    position: relative;
    display: flex;
    align-items: center;
  }

  .password-wrap input {
    padding-right: 46px;
  }

  .eye-btn {
    position: absolute;
    right: 12px;
    border: none;
    background: transparent;
    color: var(--grey);
    cursor: pointer;
    padding: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .eye-btn:hover {
    color: var(--black);
  }

  .field-error {
    color: var(--red);
    font-size: 14px;
  }

  .checkbox-row {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 17px;
    color: var(--dark-gray);
    cursor: pointer;
  }

  .checkbox-row input {
    width: 16px;
    height: 16px;
    accent-color: var(--primary);
    cursor: pointer;
  }

  .submit-btn {
    width: 100%;
  }

  .alert-error {
    padding: 12px 14px;
    border-radius: 8px;
    background: #fff1f1;
    border: 1px solid var(--red);
    color: #a11212;
    font-size: 15px;
  }

  .alert-success {
    padding: 12px 14px;
    border-radius: 8px;
    background: #f0fbe9;
    border: 1px solid var(--green);
    color: #2c6d0d;
    font-size: 15px;
  }

  .login-footer-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding-top: 6px;
  }

  .lost-hint {
    font-size: 15px;
    color: var(--dark-gray);
  }

  .demo-chips {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .demo-chip {
    padding: 5px 12px;
    border-radius: 16px;
    border: 1px solid var(--light-grey);
    background: var(--white-grey);
    color: var(--dark-gray);
    font-size: 14px;
    cursor: pointer;
    transition: border-color 0.2s ease, color 0.2s ease;
  }

  .demo-chip:hover {
    border-color: var(--primary);
    color: var(--primary);
  }

  .auth-switch {
    text-align: center;
    font-size: 15px;
    color: var(--dark-gray);
    padding-top: 8px;
    border-top: 1px solid var(--light-grey);
  }

  .auth-switch a {
    color: var(--primary);
    font-weight: 600;
  }

  .auth-switch a:hover {
    text-decoration: underline;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
  }

  @media (max-width: 480px) {
    .role-selector {
      grid-template-columns: 1fr;
    }
  }
`;
