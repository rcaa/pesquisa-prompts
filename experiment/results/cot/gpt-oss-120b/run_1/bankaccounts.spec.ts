/// <reference types="cypress" />

/**
 * Cypress acceptance tests for the Bank Accounts feature.
 *
 * The tests cover:
 *  - Listing existing bank accounts
 *  - Creating a new bank account (including form validation)
 *  - Soft‑deleting a bank account
 *  - Empty state for a user without any bank accounts
 *
 * The project provides a set of custom commands (login, database, etc.) that are
 * used throughout the suite. All selectors are based on the `data-test` attributes
 * defined in the source components.
 */

describe('Bank Accounts', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Seed the database once before the whole suite runs.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * By default each test logs in as the seeded “testuser”.
   * Individual tests can override this behaviour.
   */
  beforeEach(() => {
    cy.login('testuser', defaultPassword);
  });

  /**
   * Helper to navigate to the Bank Accounts page.
   */
  const visitBankAccounts = () => {
    cy.visit('/bankaccounts');
    // Ensure the list (or empty state) is rendered before proceeding.
    cy.get('body').should('contain', 'Bank Accounts');
  };

  /**
   * -------------------------------------------------------------------------
   * 1️⃣  LISTING BANK ACCOUNTS
   * -------------------------------------------------------------------------
   */
  it('should display a list of bank accounts for the logged‑in user', () => {
    visitBankAccounts();

    // The list should be rendered and contain at least one item.
    cy.get('[data-test=bankaccount-list]').should('exist');
    cy.get('[data-test^=bankaccount-list-item-]').should('have.length.greaterThan', 0);
  });

  /**
   * -------------------------------------------------------------------------
   * 2️⃣  CREATE BANK ACCOUNT – SUCCESS PATH
   * -------------------------------------------------------------------------
   */
  it('should allow the user to create a new bank account', () => {
    visitBankAccounts();

    // Open the creation form.
    cy.get('[data-test=bankaccount-new]').click();

    // Fill the form with valid data.
    const newBank = {
      bankName: 'Cypress Savings',
      routingNumber: '123456789',
      accountNumber: '1234567890',
    };

    cy.get('[data-test=bankaccount-bankName-input]').type(newBank.bankName);
    cy.get('[data-test=bankaccount-routingNumber-input]').type(newBank.routingNumber);
    cy.get('[data-test=bankaccount-accountNumber-input]').type(newBank.accountNumber);

    // Submit the form.
    cy.get('[data-test=bankaccount-submit]').should('not.be.disabled').click();

    // After successful creation the app redirects back to the list.
    cy.url().should('include', '/bankaccounts');

    // The newly created account should now appear in the list.
    cy.get('[data-test^=bankaccount-list-item-]')
      .contains(newBank.bankName)
      .should('be.visible');
  });

  /**
   * -------------------------------------------------------------------------
   * 3️⃣  CREATE BANK ACCOUNT – FORM VALIDATION
   * -------------------------------------------------------------------------
   */
  it('should validate the bank account creation form', () => {
    visitBankAccounts();
    cy.get('[data-test=bankaccount-new]').click();

    // Initially the submit button must be disabled.
    cy.get('[data-test=bankaccount-submit]').should('be.disabled');

    // ---- Bank name too short (less than 5 chars) ----
    cy.get('[data-test=bankaccount-bankName-input]').type('AB');
    cy.get('[data-test=bankaccount-submit]').should('be.disabled');
    cy.get('[data-test=bankaccount-bankName-input]')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Must contain at least 5 characters');

    // Clear and type a valid bank name.
    cy.get('[data-test=bankaccount-bankName-input]').clear().type('Valid Bank');

    // ---- Routing number invalid length (not 9) ----
    cy.get('[data-test=bankaccount-routingNumber-input]').type('12345');
    cy.get('[data-test=bankaccount-submit]').should('be.disabled');
    cy.get('[data-test=bankaccount-routingNumber-input]')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Must contain a valid routing number');

    // Fix routing number.
    cy.get('[data-test=bankaccount-routingNumber-input]').clear().type('123456789');

    // ---- Account number too short (less than 9) ----
    cy.get('[data-test=bankaccount-accountNumber-input]').type('123');
    cy.get('[data-test=bankaccount-submit]').should('be.disabled');
    cy.get('[data-test=bankaccount-accountNumber-input]')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Must contain at least 9 digits');

    // Fix account number.
    cy.get('[data-test=bankaccount-accountNumber-input]').clear().type('1234567890');

    // Now the form is valid and the submit button becomes enabled.
    cy.get('[data-test=bankaccount-submit]').should('not.be.disabled');
  });

  /**
   * -------------------------------------------------------------------------
   * 4️⃣  DELETE (SOFT‑DELETE) BANK ACCOUNT
   * -------------------------------------------------------------------------
   */
  it('should allow the user to soft‑delete a bank account', () => {
    visitBankAccounts();

    // Find the first non‑deleted account.
    cy.get('[data-test^=bankaccount-list-item-]')
      .filter(':contains("(Deleted)")')
      .then($deleted => {
        // If all items are already deleted, create a fresh one first.
        if ($deleted.length === Cypress.$('[data-test^=bankaccount-list-item-]').length) {
          // Create a new account to guarantee a deletable entry.
          cy.get('[data-test=bankaccount-new]').click();
          cy.get('[data-test=bankaccount-bankName-input]').type('Temp Bank');
          cy.get('[data-test=bankaccount-routingNumber-input]').type('111111111');
          cy.get('[data-test=bankaccount-accountNumber-input]').type('2222222222');
          cy.get('[data-test=bankaccount-submit]').click();
          cy.visit('/bankaccounts');
        }
      });

    // After ensuring at least one deletable item exists, click its delete button.
    cy.get('[data-test^=bankaccount-list-item-]')
      .not(':contains("(Deleted)")')
      .first()
      .as('itemToDelete');

    cy.get('@itemToDelete')
      .find('[data-test=bankaccount-delete]')
      .click();

    // The UI should now show the "(Deleted)" label and hide the delete button.
    cy.get('@itemToDelete')
      .should('contain', '(Deleted)')
      .find('[data-test=bankaccount-delete]')
      .should('not.exist');
  });

  /**
   * -------------------------------------------------------------------------
   * 5️⃣  EMPTY STATE (NO BANK ACCOUNTS)
   * -------------------------------------------------------------------------
   */
  it('should display the empty state when a user has no bank accounts', () => {
    // Create a brand‑new user that has no accounts.
    const emptyUser = {
      username: `emptyuser_${Date.now()}`,
      password: defaultPassword,
    };

    // Register the user via the API (the endpoint exists in the real app).
    cy.request('POST', `${apiUrl}/users`, emptyUser).its('status').should('eq', 200);

    // Log in as the newly created user.
    cy.login(emptyUser.username, emptyUser.password);

    // Navigate to the bank accounts page.
    visitBankAccounts();

    // Verify the empty‑list component is shown.
    cy.get('[data-test=empty-list-header]')
      .should('be.visible')
      .and('contain', 'No Bank Accounts');

    // The list itself must not be rendered.
    cy.get('[data-test=bankaccount-list]').should('not.exist');
  });
});
