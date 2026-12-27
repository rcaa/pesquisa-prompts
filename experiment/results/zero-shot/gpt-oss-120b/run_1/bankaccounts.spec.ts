/// <reference types="cypress" />

/**
 * Cypress Real World App – Bank Accounts UI tests
 *
 * Covers:
 *  • Listing bank accounts
 *  • Empty state (no accounts)
 *  • Creating a bank account (valid flow & validation)
 *  • Soft‑deleting a bank account
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`
 * and the database tasks defined in `cypress/plugins/index.ts`.
 */

describe('Bank Accounts', () => {
  const apiUrl = Cypress.env('apiUrl');
  const defaultPassword = Cypress.env('defaultPassword');

  // -------------------------------------------------------------------------
  // Global setup – seed the DB once before the suite runs
  // -------------------------------------------------------------------------
  before(() => {
    cy.task('db:seed');
  });

  // -------------------------------------------------------------------------
  // Helper – create a brand‑new user via the API (used for the empty‑state test)
  // -------------------------------------------------------------------------
  const createUser = (username: string) => {
    return cy
      .request('POST', `${apiUrl}/users`, {
        username,
        password: defaultPassword,
        firstName: 'Cypress',
        lastName: 'User',
      })
      .its('body')
      .then((body) => body.user ?? body);
  };

  // -------------------------------------------------------------------------
  // Before each test – log in as the default seeded user
  // -------------------------------------------------------------------------
  beforeEach(() => {
    // Ensure a clean DB state for each test
    cy.task('db:seed');

    // The seeded user is `testuser` (the default username used by the app)
    cy.login('testuser', defaultPassword);
    // Wait for the auth check to finish
    cy.wait('@getUserProfile');
  });

  // -------------------------------------------------------------------------
  // 1️⃣ List bank accounts for a logged‑in user
  // -------------------------------------------------------------------------
  it('should list bank accounts for the logged‑in user', () => {
    cy.visit('/bankaccounts');

    // The list should be rendered and contain at least one item
    cy.getBySel('bankaccount-list')
      .should('be.visible')
      .within(() => {
        cy.getBySelLike('bankaccount-list-item-')
          .should('have.length.greaterThan', 0);
      });
  });

  // -------------------------------------------------------------------------
  // 2️⃣ Empty state – a user with no bank accounts sees the EmptyList component
  // -------------------------------------------------------------------------
  it('should display the empty state when the user has no bank accounts', () => {
    const newUsername = `cypress_user_${Date.now()}`;

    // Create a brand‑new user (no accounts) and log in as that user
    createUser(newUsername).then(() => {
      cy.login(newUsername, defaultPassword);
      cy.wait('@getUserProfile');
      cy.visit('/bankaccounts');

      // EmptyList component should be visible
      cy.getBySel('empty-list-header')
        .should('be.visible')
        .and('contain.text', 'No Bank Accounts');
    });
  });

  // -------------------------------------------------------------------------
  // 3️⃣ Create a new bank account – happy path
  // -------------------------------------------------------------------------
  it('should create a new bank account with valid data', () => {
    const bankName = 'Cypress Bank';
    const routingNumber = '123456789';
    const accountNumber = '1234567890';

    cy.visit('/bankaccounts');

    // Open the creation form
    cy.getBySel('bankaccount-new').click();

    // Fill the form
    cy.getBySel('bankaccount-bankName-input')
      .type(bankName)
      .should('have.value', bankName);
    cy.getBySel('bankaccount-routingNumber-input')
      .type(routingNumber)
      .should('have.value', routingNumber);
    cy.getBySel('bankaccount-accountNumber-input')
      .type(accountNumber)
      .should('have.value', accountNumber);

    // Submit
    cy.getBySel('bankaccount-submit')
      .should('not.be.disabled')
      .click();

    // After successful creation we are redirected back to the list
    cy.url().should('include', '/bankaccounts');

    // The newly created account should appear in the list
    cy.getBySel('bankaccount-list')
      .contains(bankName)
      .should('be.visible');
  });

  // -------------------------------------------------------------------------
  // 4️⃣ Form validation – required fields & format constraints
  // -------------------------------------------------------------------------
  it('should show validation errors for invalid or missing input', () => {
    cy.visit('/bankaccounts');
    cy.getBySel('bankaccount-new').click();

    // Attempt to submit an empty form – button should stay disabled
    cy.getBySel('bankaccount-submit').should('be.disabled');

    // ---- Bank name too short (less than 5 chars) ----
    cy.getBySel('bankaccount-bankName-input')
      .type('AB')
      .blur();

    cy.getBySel('bankaccount-bankName-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Must contain at least 5 characters');

    // ---- Routing number wrong length (not 9) ----
    cy.getBySel('bankaccount-routingNumber-input')
      .type('123')
      .blur();

    cy.getBySel('bankaccount-routingNumber-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Must contain a valid routing number');

    // ---- Account number too short (less than 9) ----
    cy.getBySel('bankaccount-accountNumber-input')
      .type('123')
      .blur();

    cy.getBySel('bankaccount-accountNumber-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Must contain at least 9 digits');

    // The submit button must still be disabled because the form is invalid
    cy.getBySel('bankaccount-submit').should('be.disabled');
  });

  // -------------------------------------------------------------------------
  // 5️⃣ Soft‑delete a bank account – the UI should mark it as deleted
  // -------------------------------------------------------------------------
  it('should soft‑delete a bank account and display it as deleted', () => {
    cy.visit('/bankaccounts');

    // Ensure at least one account exists
    cy.getBySelLike('bankaccount-list-item-')
      .first()
      .as('firstItem');

    // Capture the bank name for later verification
    cy.get('@firstItem')
      .find('li')
      .invoke('text')
      .as('bankName');

    // Click the delete button for the first account
    cy.get('@firstItem')
      .find('[data-test=bankaccount-delete]')
      .click();

    // After deletion the list item should show "(Deleted)" and the delete button disappears
    cy.get('@firstItem')
      .should('contain.text', '(Deleted)')
      .within(() => {
        cy.get('[data-test=bankaccount-delete]').should('not.exist');
      });
  });
});
