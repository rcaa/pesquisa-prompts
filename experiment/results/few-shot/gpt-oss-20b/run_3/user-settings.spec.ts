/// <reference types="cypress" />

// cypress/tests/ui/user-settings.spec.ts
// Acceptance tests for the User Settings feature

describe("User Settings", () => {
  const username = "testuser";
  const password = Cypress.env("defaultPassword") || "password";

  beforeEach(() => {
    // Seed the database with known data
    cy.task("db:seed");

    // Authenticate the user via XState (uses the real auth flow)
    cy.loginByXstate(username, password);

    // Stub the PATCH request that updates the user profile
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    // Visit the User Settings page
    cy.visit("/settings/user");
  });

  it("renders the form with the current user profile values", () => {
    // The form should be visible
    cy.getBySel("user-settings-form").should("be.visible");

    // Each field should contain the current value from the profile
    cy.getBySel("user-settings-firstName-input")
      .should("have.value")
      .and("not.be.empty");
    cy.getBySel("user-settings-lastName-input")
      .should("have.value")
      .and("not.be.empty");
    cy.getBySel("user-settings-email-input")
      .should("have.value")
      .and("not.be.empty");
    cy.getBySel("user-settings-phoneNumber-input")
      .should("have.value")
      .and("not.be.empty");
  });

  it("shows validation errors when required fields are empty and disables submit", () => {
    // Clear the first name field and trigger validation
    cy.getBySel("user-settings-firstName-input")
      .clear()
      .blur();

    // The helper text should display the error message
    cy.getBySel("user-settings-firstName-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("be.visible")
      .and("contain", "Enter a first name");

    // The submit button should be disabled
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates the user profile successfully", () => {
    // Change the last name
    const newLastName = "UpdatedLastName";
    cy.getBySel("user-settings-lastName-input")
      .clear()
      .type(newLastName);

    // Submit the form
    cy.getBySel("user-settings-submit").click();

    // Wait for the PATCH request and verify success
    cy.wait("@updateUser")
      .its("status")
      .should("equal", 200);

    // After a successful update, the form should reflect the new value
    cy.getBySel("user-settings-lastName-input")
      .should("have.value", newLastName);

    // Optionally, reload the page and confirm persistence
    cy.reload();
    cy.getBySel("user-settings-lastName-input")
      .should("have.value", newLastName);
  });
});
