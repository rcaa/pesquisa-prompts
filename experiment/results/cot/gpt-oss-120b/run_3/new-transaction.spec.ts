/// <reference types="cypress" />

/**
 * New Transaction feature tests
 *
 * Covers:
 *  - Contact search & selection
 *  - Form validation (amount & description)
 *  - Successful payment & request flows
 *  - Confirmation step UI
 *  - Return to transaction feed and visibility of the new transaction
 */

describe('New Transaction', () => {
  // -------------------------------------------------------------------------
  // Global test setup
  // -------------------------------------------------------------------------
  before(() => {
    // Reset the DB to a known state
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Ensure we start each test logged in as a known user.
    // The default password is provided by the plugin (env.defaultPassword).
    // The seed data always creates a user with username `testuser1`.
    cy.loginByXstate('testuser1');
    // Navigate directly to the transaction creation page.
    cy.visit('/transaction/new');
    // Make sure the first step (contact selection) is visible.
    cy.getBySel('user-list-search-input').should('be.visible');
  });

  // -------------------------------------------------------------------------
  // Helper to pick a contact from the seeded data
  // -------------------------------------------------------------------------
  const pickContact = (username: string) => {
    // Search for the contact
    cy.getBySel('user-list-search-input')
      .clear()
      .type(username, { delay: 50 });

    // The list updates automatically – wait for at least one result.
    cy.getBySelLike('user-list-item-')
      .should('have.length.at.least', 1)
      .first()
      .then(($el) => {
        // Extract the user id from the data-test attribute
        const dataTest = $el.attr('data-test')!;
        const id = dataTest.replace('user-list-item-', '');
        // Click the item to select the receiver
        cy.wrap($el).click();
        return cy.wrap(id);
      });
  };

  // -------------------------------------------------------------------------
  // Validation tests
  // -------------------------------------------------------------------------
  it('displays validation errors and disables submit buttons when form is incomplete', () => {
    // Move to step two by selecting a contact
    pickContact('testuser2');

    // Verify we are on step two (amount input should be visible)
    cy.getBySel('transaction-create-amount-input').should('be.visible');
    cy.getBySel('transaction-create-description-input').should('be.visible');

    // Buttons should be disabled initially
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled')
      .and('contain', 'Pay');
    cy.getBySel('transaction-create-submit-request')
      .should('be.disabled')
      .and('contain', 'Request');

    // Enter an invalid amount (empty) – keep button disabled
    cy.getBySel('transaction-create-description-input')
      .type('Dinner')
      .blur();

    // Still disabled because amount is missing
    cy.getBySel('transaction-create-submit-payment').should('be.disabled');
    cy.getBySel('transaction-create-submit-request').should('be.disabled');

    // Enter a valid amount
    cy.getBySel('transaction-create-amount-input')
      .type('25')
      .blur();

    // Now both buttons become enabled
    cy.getBySel('transaction-create-submit-payment')
      .should('not.be.disabled');
    cy.getBySel('transaction-create-submit-request')
      .should('not.be.disabled');

    // Clear the description – buttons should be disabled again
    cy.getBySel('transaction-create-description-input')
      .clear()
      .blur();

    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled');
    cy.getBySel('transaction-create-submit-request')
      .should('be.disabled');
  });

  // -------------------------------------------------------------------------
  // Payment flow
  // -------------------------------------------------------------------------
  it('creates a payment transaction and shows the confirmation step', () => {
    // 1️⃣ Select a contact
    pickContact('testuser2').as('receiverId');

    // 2️⃣ Fill out the transaction form
    const amount = '50';
    const description = 'Lunch';

    cy.getBySel('transaction-create-amount-input')
      .type(amount);
    cy.getBySel('transaction-create-description-input')
      .type(description);

    // 3️⃣ Submit as a payment
    cy.getBySel('transaction-create-submit-payment')
      .click();

    // 4️⃣ Confirmation step – verify details
    cy.getBySel('new-transaction-return-to-transactions')
      .should('be.visible');

    cy.getBySel('new-transaction-create-another-transaction')
      .should('be.visible');

    // The text should contain "Paid $50.00 for Lunch"
    cy.contains(/^Paid\s+\$\d{1,3}(,\d{3})*(\.\d{2})?\s+for\s+Lunch$/)
      .should('be.visible');

    // 5️⃣ Return to the transaction feed and verify the new entry appears
    cy.getBySel('new-transaction-return-to-transactions')
      .click();

    // The feed should contain a transaction item with the description we used
    cy.getBySelLike('transaction-item')
      .contains(description)
      .should('be.visible');
  });

  // -------------------------------------------------------------------------
  // Request flow
  // -------------------------------------------------------------------------
  it('creates a request transaction and shows the confirmation step', () => {
    // 1️⃣ Select a contact (different user to avoid duplicate)
    pickContact('testuser3').as('receiverId');

    // 2️⃣ Fill out the transaction form
    const amount = '75';
    const description = 'Concert tickets';

    cy.getBySel('transaction-create-amount-input')
      .type(amount);
    cy.getBySel('transaction-create-description-input')
      .type(description);

    // 3️⃣ Submit as a request
    cy.getBySel('transaction-create-submit-request')
      .click();

    // 4️⃣ Confirmation step – verify details
    cy.getBySel('new-transaction-return-to-transactions')
      .should('be.visible');

    // The text should contain "Requested $75.00 for Concert tickets"
    cy.contains(/^Requested\s+\$\d{1,3}(,\d{3})*(\.\d{2})?\s+for\s+Concert tickets$/)
      .should('be.visible');

    // 5️⃣ Return to the transaction feed and verify the new entry appears
    cy.getBySel('new-transaction-return-to-transactions')
      .click();

    cy.getBySelLike('transaction-item')
      .contains(description)
      .should('be.visible');
  });

  // -------------------------------------------------------------------------
  // Create another transaction from the confirmation screen
  // -------------------------------------------------------------------------
  it('allows creating another transaction directly from the confirmation step', () => {
    // Select a contact and create a payment (reuse previous steps)
    pickContact('testuser2');

    cy.getBySel('transaction-create-amount-input')
      .type('30');
    cy.getBySel('transaction-create-description-input')
      .type('Coffee');

    cy.getBySel('transaction-create-submit-payment')
      .click();

    // On confirmation step, click "Create Another Transaction"
    cy.getBySel('new-transaction-create-another-transaction')
      .click();

    // Should be back on step one (contact selection)
    cy.getBySel('user-list-search-input')
      .should('be.visible');

    // Ensure the form is reset (amount input should not exist yet)
    cy.getBySel('transaction-create-amount-input')
      .should('not.exist');
  });
});
