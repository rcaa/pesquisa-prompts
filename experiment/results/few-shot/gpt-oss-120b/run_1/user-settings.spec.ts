/// <reference types="cypress" />

/**
 * Cypress Real World App – User Settings acceptance tests
 *
 * Covers:
 *  1. Rendering of the settings form with the current user's data.
 *  2. Form validation – required fields and disabled submit button.
 *  3. Successful profile update – UI, network request and persisted data.
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`:
 *   - cy.login(username, password)
 *   - cy.getBySel(selector)
 *   - cy.task('db:seed')
 *   - cy.task('find:database')
 *
 * Cypress version: 5.4.0 (matches the project configuration)
 */

describe('User Settings', () => {
  const username = 'testuser1';
  const password = Cypress.env('defaultPassword');

  // Helper to fetch the seeded user from the in‑memory DB
  const fetchCurrentUser = () => {
    return cy
      .task('find:database', {
        entity: 'users',
        query: { username },
      })
      .then((users: any[]) => {
        // `find:database` returns an array – we expect exactly one match
        expect(users).to.have.length(1);
        return users[0];
      });
  };

  beforeEach(() => {
    // Reset & seed the DB so we have a known user state
    cy.task('db:seed');

    // Log in via the UI (this also sets the auth cookie / session)
    cy.login(username, password);

    // After login the app redirects to the dashboard – now visit settings
    cy.visit('/settings');

    // Ensure the settings page has loaded
    cy.getBySel('user-settings-form').should('be.visible');
  });

  it('renders the form with the current user profile', () => {
    // Grab the user directly from the DB to compare UI values
    fetchCurrentUser().then((user) => {
      cy.getBySel('user-settings-firstName-input')
        .should('have.value', user.firstName);
      cy.getBySel('user-settings-lastName-input')
        .should('have.value', user.lastName);
      cy.getBySel('user-settings-email-input')
        .should('have.value', user.email);
      cy.getBySel('user-settings-phoneNumber-input')
        .should('have.value', user.phoneNumber);
    });
  });

  it('disables the Save button when required fields are empty', () => {
    // Clear a required field – first name – and trigger validation
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .blur();

    // The submit button should now be disabled
    cy.getBySel('user-settings-submit')
      .should('be.disabled');

    // Optionally verify that the input shows an error state
    cy.getBySel('user-settings-firstName-input')
      .should('have.attr', 'aria-invalid', 'true');
  });

  it('updates the user profile successfully', () => {
    // Stub the PATCH request that updates the user
    cy.server();
    cy.route('PATCH', '/users/*').as('updateUser');

    // Change the first name to a new value
    const newFirstName = 'Cypress';
    cy.getBySel('user-settings-firstName-input')
      .clear()
      .type(newFirstName);

    // Submit the form
    cy.getBySel('user-settings-submit')
      .should('not.be.disabled')
      .click();

    // Wait for the backend request and assert the response
    cy.wait('@updateUser')
      .its('status')
      .should('eq', 204); // the route returns 204 No Content on success

    // Verify that the UI reflects the new value immediately
    cy.getBySel('user-settings-firstName-input')
      .should('have.value', newFirstName);

    // Finally, confirm that the change persisted in the DB
    fetchCurrentUser().then((user) => {
      expect(user.firstName).to.equal(newFirstName);
    });
  });
});
