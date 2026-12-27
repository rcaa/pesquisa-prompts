/// <reference types="cypress" />

/**
 * Cypress Real World App – Bank Accounts UI tests
 *
 * Covers:
 *  • Listing of bank accounts
 *  • Empty state handling
 *  • Form validation (required & format)
 *  • Successful creation of a bank account
 *  • Soft‑deletion of a bank account
 *
 * The test suite relies on the custom commands defined in
 * `cypress/support/commands.ts`:
 *   - cy.login(username, password)
 *   - cy.getBySel(selector)
 *   - cy.getBySelLike(selector)
 *
 * Database seeding is performed once before the whole suite.
 */

describe('Bank Accounts feature', () => {
  const username = 'testuser'; // default seeded user
  const password = Cypress.env('defaultPassword');

  // -------------------------------------------------------------------------
  // Global setup
  // -------------------------------------------------------------------------
  before(() => {
    // Reset the in‑memory DB to a known state
    cy.task('db:seed');
  });

  // Ensure we start each test logged in as the seeded user
  beforeEach(() => {
    cy.login(username, password);
  });

  // -------------------------------------------------------------------------
  // Helper to delete all visible bank accounts (soft‑delete)
  // -------------------------------------------------------------------------
  const deleteAllBankAccounts = () => {
    // The list may be empty – guard against that
    cy.get('body').then(($body) => {
      if ($body.find('[data-test^=bankaccount-list-item-]').length) {
        cy.get('[data-test^=bankaccount-list-item-]').each(($item) => {
          cy.wrap($item).within(() => {
            cy.get('[data-test=bankaccount-delete]').click({ force: true });
          });
        });
      }
    });
  };

  // -------------------------------------------------------------------------
  // 1️⃣ Listing – at least one account should be displayed for the seeded user
  // -------------------------------------------------------------------------
  it('should display a list of bank accounts for the logged‑in user', () => {
    cy.visit('/bankaccounts');

    // The list container must exist
    cy.getBySel('bankaccount-list').should('exist');

    // At least one list item should be rendered
    cy.get('[data-test^=bankaccount-list-item-]')
      .should('have.length.greaterThan', 0)
      .first()
      .within(() => {
        // Each item should show a bank name (non‑empty text)
        cy.get('Typography')
          .invoke('text')
          .should('match', /\S/);
      });
  });

  // -------------------------------------------------------------------------
  // 2️⃣ Empty state – after removing all accounts the UI should show the EmptyList
  // -------------------------------------------------------------------------
  it('should show the empty state when the user has no bank accounts', () => {
    // Ensure we start from a clean list
    cy.visit('/bankaccounts');
    deleteAllBankAccounts();

    // After deletions the EmptyList component should be visible
    cy.getBySel('empty-list-header')
      .should('be.visible')
      .and('contain.text', 'No Bank Accounts');

    // The list itself must not be present
    cy.getBySel('bankaccount-list').should('not.exist');
  });

  // -------------------------------------------------------------------------
  // 3️⃣ Form validation – required fields and format constraints
  // -------------------------------------------------------------------------
  it('should validate the bank account creation form', () => {
    cy.visit('/bankaccounts/new');

    // Attempt to submit an empty form – required field errors should appear
    cy.getBySel('bankaccount-submit').click();

    // Yup error messages defined in the component
    cy.get('[data-test=bankaccount-bankName-input] + .MuiFormHelperText-root')
      .should('contain.text', 'Enter a bank name');
    cy.get('[data-test=bankaccount-routingNumber-input] + .MuiFormHelperText-root')
      .should('contain.text', 'Enter a valid bank routing number');
    cy.get('[data-test=bankaccount-accountNumber-input] + .MuiFormHelperText-root')
      .should('contain.text', 'Enter a valid bank account number');

    // Fill fields with *invalid* values to trigger format errors
    cy.getBySel('bankaccount-bankName-input').type('AB'); // <5 chars
    cy.getBySel('bankaccount-routingNumber-input').type('12345678'); // 8 digits (needs 9)
    cy.getBySel('bankaccount-accountNumber-input').type('12345678'); // 8 digits (needs >=9)

    // The same submit button – errors should now reflect min‑length constraints
    cy.getBySel('bankaccount-submit').click();

    cy.get('[data-test=bankaccount-bankName-input] + .MuiFormHelperText-root')
      .should('contain.text', 'Must contain at least 5 characters');
    cy.get('[data-test=bankaccount-routingNumber-input] + .MuiFormHelperText-root')
      .should('contain.text', 'Must contain a valid routing number');
    cy.get('[data-test=bankaccount-accountNumber-input] + .MuiFormHelperText-root')
      .should('contain.text', 'Must contain at least 9 digits');
  });

  // -------------------------------------------------------------------------
  // 4️⃣ Successful creation – a new account appears in the list after submit
  // -------------------------------------------------------------------------
  it('should allow creating a new bank account and display it in the list', () => {
    const bankName = 'Cypress Bank';
    const routingNumber = '123456789';
    const accountNumber = '1234567890';

    cy.visit('/bankaccounts/new');

    // Fill the form with valid data
    cy.getBySel('bankaccount-bankName-input').type(bankName);
    cy.getBySel('bankaccount-routingNumber-input').type(routingNumber);
    cy.getBySel('bankaccount-accountNumber-input').type(accountNumber);

    // Submit – the component redirects to /bankaccounts on success
    cy.getBySel('bankaccount-submit').click();

    // Verify we are back on the list page
    cy.location('pathname').should('eq', '/bankaccounts');

    // The newly created account should be present in the list
    cy.get('[data-test^=bankaccount-list-item-]')
      .should('contain.text', bankName)
      .and('contain.text', routingNumber) // routing number is not displayed but we can at least check bank name
      .first()
      .within(() => {
        // Ensure the Delete button is available (i.e., not soft‑deleted)
        cy.get('[data-test=bankaccount-delete]').should('be.visible');
      });
  });

  // -------------------------------------------------------------------------
  // 5️⃣ Soft‑deletion – clicking Delete marks the account as deleted
  // -------------------------------------------------------------------------
  it('should soft‑delete a bank account and reflect the deleted state in the UI', () => {
    // Ensure at least one account exists – create one if necessary
    cy.visit('/bankaccounts');
    cy.get('body').then(($body) => {
      if ($body.find('[data-test^=bankaccount-list-item-]').length === 0) {
        // No accounts – create one via the UI
        cy.getBySel('bankaccount-new').click();
        cy.getBySel('bankaccount-bankName-input').type('Delete Me Bank');
        cy.getBySel('bankaccount-routingNumber-input').type('111111111');
        cy.getBySel('bankaccount-accountNumber-input').type('2222222222');
        cy.getBySel('bankaccount-submit').click();
        cy.location('pathname').should('eq', '/bankaccounts');
      }
    });

    // Grab the first account's id from its data-test attribute
    cy.get('[data-test^=bankaccount-list-item-]')
      .first()
      .invoke('attr', 'data-test')
      .then((attr) => {
        const match = attr?.match(/bankaccount-list-item-(.+)/);
        const accountId = match ? match[1] : null;
        expect(accountId, 'account id extracted').to.be.a('string');

        // Delete the account
        cy.get(`[data-test=bankaccount-list-item-${accountId}]`).within(() => {
          cy.get('[data-test=bankaccount-delete]').click();
        });

        // After deletion the item should show "(Deleted)" and no Delete button
        cy.get(`[data-test=bankaccount-list-item-${accountId}]`).within(() => {
          cy.contains('(Deleted)').should('be.visible');
          cy.get('[data-test=bankaccount-delete]').should('not.exist');
        });
      });
  });
});
