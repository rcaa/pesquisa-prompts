/// <reference types="cypress" />

// cypress/tests/ui/user-settings.spec.ts
import { User } from "../../src/models/user";

describe("User Settings", () => {
  const username = "testuser";
  const password = "Password123!";

  before(() => {
    // Seed the database once for the entire suite
    cy.task("db:seed");
  });

  beforeEach(() => {
    // Ensure a fresh user session for each test
    cy.login(username, password);
  });

  afterEach(() => {
    // Logout after each test to avoid session bleed
    cy.logoutByXstate();
  });

  it("renders the user settings form with current values", () => {
    cy.visit("/settings");
    cy.getBySel("user-settings-form").should("be.visible");

    // Verify that each field is pre‑filled with the current user data
    cy.window().then((win) => {
      const user: User = win.authService.state.context.user;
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
    cy.visit("/settings");
    cy.getBySel("user-settings-form").within(() => {
      // Clear all fields
      cy.getBySel("user-settings-firstName-input").clear();
      cy.getBySel("user-settings-lastName-input").clear();
      cy.getBySel("user-settings-email-input").clear();
      cy.getBySel("user-settings-phoneNumber-input").clear();

      // Submit the form
      cy.getBySel("user-settings-submit").click();
    });

    // Each field should display its respective error message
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

  it("shows validation error for invalid email and phone number", () => {
    cy.visit("/settings");
    cy.getBySel("user-settings-form").within(() => {
      cy.getBySel("user-settings-email-input").clear().type("invalid-email");
      cy.getBySel("user-settings-phoneNumber-input")
        .clear()
        .type("12345");
      cy.getBySel("user-settings-submit").click();
    });

    cy.getBySel("user-settings-email-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Must contain a valid email address");
    cy.getBySel("user-settings-phoneNumber-input")
      .parent()
      .find(".MuiFormHelperText-root")
      .should("contain.text", "Phone number is not valid");
  });

  it("updates user profile successfully", () => {
    const newFirstName = "UpdatedFirst";
    const newLastName = "UpdatedLast";
    const newEmail = "updated@example.com";
    const newPhone = "+1 (555) 123-4567";

    cy.visit("/settings");
    cy.getBySel("user-settings-form").within(() => {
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
    });

    // The submit button should be disabled while submitting
    cy.getBySel("user-settings-submit").should("be.disabled");

    // After the request completes, the form should be re‑enabled
    cy.getBySel("user-settings-submit").should("not.be.disabled");

    // Verify that the backend has the updated data
    cy.database("find", "users", { id: cy.state("authService").state.context.user.id })
      .then((users: any[]) => {
        const updatedUser = users[0];
        expect(updatedUser.firstName).to.eq(newFirstName);
        expect(updatedUser.lastName).to.eq(newLastName);
        expect(updatedUser.email).to.eq(newEmail);
        expect(updatedUser.phoneNumber).to.eq(newPhone);
      });

    // Verify that the UI reflects the updated values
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
