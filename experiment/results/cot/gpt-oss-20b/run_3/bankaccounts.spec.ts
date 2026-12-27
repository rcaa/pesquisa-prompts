/// <reference types="cypress" />

// cypress/tests/ui/bankaccounts.spec.ts
// Acceptance tests for the Bank Accounts feature

describe('Bank Accounts', () => {
  const apiUrl = Cypress.env('apiUrl');
  const username = 'user1';
  const password = Cypress.env('defaultPassword');

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  /**
   * Extract the bank account id from a data-test attribute
   * e.g. "bankaccount-list-item-abc123" -> "abc123"
   */
  const extractIdFromDataTest = (dataTest: string) => {
    const match = dataTest.match(/bankaccount-list-item-(.+)/);
    return match ? match[1] : null;
  };

  /**
   * Delete all bank accounts for the current user via the API.
   * Assumes the user is already authenticated.
   */
  const deleteAllAccounts = () => {
    cy.database('find', 'bankAccounts', { userId: username }).then((data) => {
      const accounts = data.results as { id: string }[];
      if (accounts.length === 0) return;
      // Delete each account
      accounts.forEach((acc) => {
        cy.request('DELETE', `${apiUrl}/bankAccounts/${acc.id}`);
      });
    });
  };

  // ------------------------------------------------------------------
  // Test setup
  // ------------------------------------------------------------------
  before(() => {
    // Seed the database once for the entire suite
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Ensure a clean state for each test
    deleteAllAccounts();
    // Login as a known user
    cy.login(username, password);
  });

  // ------------------------------------------------------------------
  // Tests
  // ------------------------------------------------------------------
  it('should list existing bank accounts', () => {
    // Seed a bank account via the API
    cy.request('POST', `${apiUrl}/bankAccounts`, {
      userId: username,
      bankName: 'Test Bank',
      routingNumber: '123456789',
      accountNumber: '9876543210',
    });

    cy.visit('/bankaccounts');

    cy.getBySel('bankaccount-list')
      .should('exist')
      .within(() => {
        cy.getBySelLike('bankaccount-list-item-')
          .should('have.length.greaterThan', 0)
          .first()
          .within(() => {
            cy.contains('Test Bank');
          });
      });
  });

  it('should create a new bank account with valid data', () => {
    cy.visit('/bankaccounts');

    cy.getBySel('bankaccount-new').click();

    cy.getBySel('bankaccount-form').within(() => {
      cy.getBySel('bankaccount-bankName-input')
        .type('New Bank')
        .should('have.value', 'New Bank');

      cy.getBySel('bankaccount-routingNumber-input')
        .type('111222333')
        .should('have.value', '111222333');

      cy.getBySel('bankaccount-accountNumber-input')
        .type('1234567890')
        .should('have.value', '1234567890');

      cy.getBySel('bankaccount-submit')
        .should('not.be.disabled')
        .click();
    });

    // After submission, we should be redirected back to the list
    cy.url().should('include', '/bankaccounts');

    cy.getBySel('bankaccount-list')
      .should('exist')
      .within(() => {
        cy.getBySelLike('bankaccount-list-item-')
          .should('contain', 'New Bank')
          .and('have.length.greaterThan', 0);
      });
  });

  it('should validate the bank account form', () => {
    cy.visit('/bankaccounts');

    cy.getBySel('bankaccount-new').click();

    // Submit without filling any fields
    cy.getBySel('bankaccount-submit').should('be.disabled');

    // Fill invalid routing number (8 digits instead of 9)
    cy.getBySel('bankaccount-routingNumber-input')
      .type('12345678')
      .should('have.value', '12345678');

    // Error message should appear
    cy.getBySel('bankaccount-routingNumber-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Must contain a valid routing number');

    // Correct routing number
    cy.getBySel('bankaccount-routingNumber-input')
      .clear()
      .type('123456789');

    // Now the submit button should be enabled
    cy.getBySel('bankaccount-submit').should('not.be.disabled');
  });

  it('should soft‑delete a bank account', () => {
    // Create an account first
    cy.request('POST', `${apiUrl}/bankAccounts`, {
      userId: username,
      bankName: 'Delete Me',
      routingNumber: '999888777',
      accountNumber: '5555555555',
    }).then((res) => {
      const accountId = res.body.account.id;

      cy.visit('/bankaccounts');

      // Find the delete button for this account
      cy.getBySel(`bankaccount-list-item-${accountId}`)
        .within(() => {
          cy.getBySel('bankaccount-delete').click();
        });

      // The item should still be present but marked as deleted
      cy.getBySel(`bankaccount-list-item-${accountId}`)
        .should('exist')
        .within(() => {
          cy.contains('(Deleted)');
          cy.getBySel('bankaccount-delete').should('not.exist');
        });
    });
  });

  it('should show an empty list when no bank accounts exist', () => {
    cy.visit('/bankaccounts');

    cy.getBySel('empty-list-header')
      .should('contain', 'No Bank Accounts');

    // The "Create" button should still be visible
    cy.getBySel('bankaccount-new').should('be.visible');
  });
});
