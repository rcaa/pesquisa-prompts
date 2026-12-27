/// <reference types="cypress" />

/**
 * Cypress Real World App – User Settings Acceptance Tests
 *
 * Covers:
 *  1. Rendering of the user‑settings form with pre‑filled data.
 *  2. Form validation (required fields, email & phone formats) and disabled submit state.
 *  3. Successful profile update (PATCH /users/:id) and UI reflects the change.
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *   - cy.loginByApi()
 *   - cy.getBySel()
 *   - cy.task('db:seed')
 *   - cy.task('find:database')
 *
 * Cypress version: 5.4.0 (as defined in package.json)
 */

describe('User Settings', () => {
  const username = 'testuser'; // default seeded user (see testdata seed)
  const password = Cypress.env('defaultPassword');

  // Helper to fetch the seeded user from the test‑data API
  const fetchUser = () => {
    return cy
      .task<any>('find:database', {
        entity: 'users',
        query: { username },
      })
      .then((result) => {
        // `result` is the first matching user object
        expect(result).to.have.property('id');
        return result;
      });
  };

  before(() => {
    // Reset DB to a known state
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Authenticate via API (sets the session cookie)
    cy.loginByApi(username, password);
    // Navigate to the settings page
    cy.visit('/settings');
    // Ensure the page has loaded
    cy.getBySel('user-settings-form').should('be.visible');
  });

  it('renders the form with the current user data', () => {
    fetchUser().then((user) => {
      // First name
      cy.getBySel('user-settings-firstName-input')
        .should('have.value', user.firstName);
      // Last name
      cy.getBySel('user-settings-lastName-input')
        .should('have.value', user.lastName);
      // Email
      cy.getBySel('user-settings-email-input')
        .should('have.value', user.email);
      // Phone number
      cy.getBySel('user-settings-phoneNumber-input')
        .should('have.value', user.phoneNumber);
    });
  });

  it('validates required fields and input formats', () => {
    // ----- First name required -----
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .blur(); // trigger validation
    cy.contains('Enter a first name').should('be.visible');

    // ----- Last name required -----
    cy.getBySel('user-settings-lastName-input')
      .clear()
      .blur();
    cy.contains('Enter a last name').should('be.visible');

    // ----- Email format -----
    cy.getBySel('user-settings-email-input')
      .clear()
      .type('invalid-email')
      .blur();
    cy.contains('Must contain a valid email address').should('be.visible');

    // ----- Phone number format -----
    cy.getBySel('user-settings-phoneNumber-input')
      .clear()
      .type('123')
      .blur();
    cy.contains('Phone number is not valid').should('be.visible');

    // Submit button must stay disabled while any validation error exists
    cy.getBySel('user-settings-submit')
      .should('be.disabled');
  });

  it('updates the user profile successfully', () => {
    // Grab the original user to know the id
    fetchUser().then((user) => {
      const newFirstName = `${user.firstName}_updated`;

      // Intercept the PATCH request that updates the user
      cy.intercept('PATCH', `/users/${user.id}`).as('updateUser');

      // Change first name only (keep other fields unchanged)
      cy.getBySel('user-settings-firstName-input')
        .clear()
        .type(newFirstName);

      // Ensure the submit button becomes enabled
      cy.getBySel('user-settings-submit')
        .should('not.be.disabled')
        .click();

      // Verify the request payload
      cy.wait('@updateUser').its('request.body').should((body) => {
        expect(body).to.have.property('firstName', newFirstName);
        // other fields should still be present (they are sent by the form)
        expect(body).to.have.property('lastName', user.lastName);
        expect(body).to.have.property('email', user.email);
        expect(body).to.have.property('phoneNumber', user.phoneNumber);
      });

      // After a successful update the UI should reflect the new value
      cy.getBySel('user-settings-firstName-input')
        .should('have.value', newFirstName);

      // Optional: verify the DB was updated (re‑query the user)
      cy.task<any>('find:database', {
        entity: 'users',
        query: { id: user.id },
      }).then((updatedUser) => {
        expect(updatedUser.firstName).to.equal(newFirstName);
      });
    });
  });
});
