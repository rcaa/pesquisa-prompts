/// <reference types="cypress" />

// cypress/tests/ui/user-settings.spec.ts
import { User } from "../../src/models/user";

describe("User Settings", () => {
  const apiUrl = Cypress.env("apiUrl");
  const defaultPassword = Cypress.env("defaultPassword") || "password";

  // Helper to get the first seeded user
  const getFirstUser = (): Cypress.Chainable<User> =>
    cy.database("find", "users", { limit: 1 }).then((data) => data.results[0]);

  beforeEach(() => {
    // Seed the database before each test
    cy.task("db:seed");
  });

  it("renders the user settings form with current user data", () => {
    getFirstUser().then((user) => {
      cy.login(user.username, defaultPassword);

      cy.visit("/settings");

      // Verify each field contains the current user value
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

  it("shows validation errors for required fields", () => {
    getFirstUser().then((user) => {
      cy.login(user.username, defaultPassword);
      cy.visit("/settings");

      // Clear required fields
      cy.getBySel("user-settings-firstName-input").clear();
      cy.getBySel("user-settings-lastName-input").clear();
      cy.getBySel("user-settings-email-input").clear();
      cy.getBySel("user-settings-phoneNumber-input").clear();

      // Submit the form
      cy.getBySel("user-settings-submit").click();

      // Expect validation messages
      cy.getBySel("user-settings-firstName-input")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Enter a first name");
      cy.getBySel("user-settings-lastName-input")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Enter a last name");
      cy.getBySel("user-settings-email-input")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Enter an email address");
      cy.getBySel("user-settings-phoneNumber-input")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Enter a phone number");
    });
  });

  it("shows validation error for invalid email and phone number", () => {
    getFirstUser().then((user) => {
      cy.login(user.username, defaultPassword);
      cy.visit("/settings");

      cy.getBySel("user-settings-email-input").clear().type("invalid-email");
      cy.getBySel("user-settings-phoneNumber-input")
        .clear()
        .type("12345");

      cy.getBySel("user-settings-submit").click();

      cy.getBySel("user-settings-email-input")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Must contain a valid email address");
      cy.getBySel("user-settings-phoneNumber-input")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Phone number is not valid");
    });
  });

  it("updates user profile successfully", () => {
    getFirstUser().then((user) => {
      cy.login(user.username, defaultPassword);
      cy.visit("/settings");

      const newFirstName = "UpdatedFirst";
      const newLastName = "UpdatedLast";
      const newEmail = "updated@example.com";
      const newPhone = "+1 555 123 4567";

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

      cy.getBySel("user-settings-submit").click();

      // The submit button should be disabled while submitting
      cy.getBySel("user-settings-submit").should("be.disabled");

      // After submission, reload the page to verify persisted values
      cy.reload();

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
});
