/// <reference types="cypress" />

// cypress/tests/ui/user-settings.spec.ts
import { User } from "../../src/models/user";

describe("User Settings", () => {
  const username = "user1";
  const password = Cypress.env("defaultPassword") as string;

  // Seed the database before each test run
  beforeEach(() => {
    cy.task("db:seed");
  });

  // Helper to get the current user from the database
  const getCurrentUser = (): Cypress.Chainable<User> =>
    cy.database("find", "users", { username });

  // Login before each test
  beforeEach(() => {
    cy.loginByXstate(username, password);
  });

  it("renders the form with the current user data", () => {
    getCurrentUser().then((user) => {
      cy.getBySel("user-settings-firstName-input")
        .should("have.value", user.firstName);
      cy.getBySel("user-settings-lastName-input")
        .should("have.value", user.lastName);
      cy.getBySel("user-settings-email-input")
        .should("have.value", user.email);
      cy.getBySel("user-settings-phoneNumber-input")
        .should("have.value", user.phoneNumber);
    });
  });

  it("shows validation errors when required fields are empty", () => {
    // Clear all fields
    cy.getBySel("user-settings-firstName-input").clear();
    cy.getBySel("user-settings-lastName-input").clear();
    cy.getBySel("user-settings-email-input").clear();
    cy.getBySel("user-settings-phoneNumber-input").clear();

    // Submit the form
    cy.getBySel("user-settings-submit").click();

    // Check that the submit button is disabled
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Check error messages
    cy.getBySel("user-settings-firstName-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain", "Enter a first name");

    cy.getBySel("user-settings-lastName-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain", "Enter a last name");

    cy.getBySel("user-settings-email-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain", "Enter an email address");

    cy.getBySel("user-settings-phoneNumber-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain", "Enter a phone number");
  });

  it("shows an error for an invalid email address", () => {
    cy.getBySel("user-settings-email-input")
      .clear()
      .type("invalid-email");

    cy.getBySel("user-settings-submit").click();

    cy.getBySel("user-settings-email-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain", "Must contain a valid email address");
  });

  it("shows an error for an invalid phone number", () => {
    cy.getBySel("user-settings-phoneNumber-input")
      .clear()
      .type("123");

    cy.getBySel("user-settings-submit").click();

    cy.getBySel("user-settings-phoneNumber-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain", "Phone number is not valid");
  });

  it("updates the user profile successfully", () => {
    const newFirstName = "UpdatedFirst";
    const newLastName = "UpdatedLast";
    const newEmail = "updated@example.com";
    const newPhone = "+1 555 123 4567";

    // Update fields
    cy.getBySel("user-settings-firstName-input")
      .clear()
      .type(newFirstName);
    cy.getBySel("user-settings-lastName-input")
      .clear()
      .type(newLastName);
    cy.getBySel("user-settings-email-input")
      .clear()
      .type(newEmail);
    cy.getBySel("user-settings-phoneNumber-input")
      .clear()
      .type(newPhone);

    // Submit
    cy.getBySel("user-settings-submit").click();

    // The button should be disabled while submitting
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Wait for the update to finish
    cy.wait(500);

    // Reload the page to verify persistence
    cy.reload();

    // Verify that the new values are persisted
    cy.getBySel("user-settings-firstName-input")
      .should("have.value", newFirstName);
    cy.getBySel("user-settings-lastName-input")
      .should("have.value", newLastName);
    cy.getBySel("user-settings-email-input")
      .should("have.value", newEmail);
    cy.getBySel("user-settings-phoneNumber-input")
      .should("have.value", newPhone);
  });
});
