/// <reference types="cypress" />

import { User } from "../../src/models/user";

describe("User Settings", () => {
  const testUser = {
    username: "testuser",
    password: "Password123!",
  };

  before(() => {
    // Seed the database once for all tests
    cy.task("db:seed");
  });

  beforeEach(() => {
    // Ensure a clean state and log in before each test
    cy.loginByXstate(testUser.username, testUser.password);
  });

  afterEach(() => {
    // Log out after each test to avoid cross‑test contamination
    cy.logoutByXstate();
  });

  it("renders the user settings form with current profile data", () => {
    cy.visit("/settings/user");
    cy.getBySel("user-settings-form").should("be.visible");

    // Verify that the form fields are pre‑filled with the current user data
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

  it("validates required fields and shows error messages", () => {
    cy.visit("/settings/user");
    cy.getBySel("user-settings-form").within(() => {
      // Clear all fields to trigger validation
      cy.getBySel("user-settings-firstName-input").clear().blur();
      cy.getBySel("user-settings-lastName-input").clear().blur();
      cy.getBySel("user-settings-email-input").clear().blur();
      cy.getBySel("user-settings-phoneNumber-input").clear().blur();

      // Check that error messages appear
      cy.contains("Enter a first name").should("be.visible");
      cy.contains("Enter a last name").should("be.visible");
      cy.contains("Enter an email address").should("be.visible");
      cy.contains("Enter a phone number").should("be.visible");

      // Submit button should be disabled
      cy.getBySel("user-settings-submit").should("be.disabled");
    });
  });

  it("updates user profile successfully", () => {
    const updatedProfile = {
      firstName: "Updated",
      lastName: "User",
      email: "updated@example.com",
      phoneNumber: "+1 555 123 4567",
      defaultPrivacyLevel: "PUBLIC",
    };

    cy.visit("/settings/user");
    cy.getBySel("user-settings-form").within(() => {
      cy.getBySel("user-settings-firstName-input")
        .clear()
        .type(updatedProfile.firstName);
      cy.getBySel("user-settings-lastName-input")
        .clear()
        .type(updatedProfile.lastName);
      cy.getBySel("user-settings-email-input")
        .clear()
        .type(updatedProfile.email);
      cy.getBySel("user-settings-phoneNumber-input")
        .clear()
        .type(updatedProfile.phoneNumber);
      cy.getBySel("user-settings-submit").click();
    });

    // Wait for the XState service to finish the update
    cy.wait(500);

    // Verify that the form now shows the updated values
    cy.getBySel("user-settings-firstName-input")
      .should("have.value", updatedProfile.firstName);
    cy.getBySel("user-settings-lastName-input")
      .should("have.value", updatedProfile.lastName);
    cy.getBySel("user-settings-email-input")
      .should("have.value", updatedProfile.email);
    cy.getBySel("user-settings-phoneNumber-input")
      .should("have.value", updatedProfile.phoneNumber);

    // Verify that the backend data was updated
    cy.request({
      method: "GET",
      url: `${Cypress.env("apiUrl")}/users/${testUser.username}`,
    }).then((response) => {
      const user: User = response.body.user;
      expect(user.firstName).to.eq(updatedProfile.firstName);
      expect(user.lastName).to.eq(updatedProfile.lastName);
      expect(user.email).to.eq(updatedProfile.email);
      expect(user.phoneNumber).to.eq(updatedProfile.phoneNumber);
    });
  });

  it("shows error when email is already taken", () => {
    // Create a second user with a conflicting email
    cy.task("database", "find", "users", { username: "otheruser" }).then(
      (existing) => {
        if (!existing) {
          cy.request("POST", `${Cypress.env("apiUrl")}/users`, {
            username: "otheruser",
            password: "Password123!",
            email: "conflict@example.com",
            firstName: "Other",
            lastName: "User",
            phoneNumber: "+1 555 000 0000",
          });
        }
      }
    );

    // Attempt to update current user email to the conflicting one
    cy.visit("/settings/user");
    cy.getBySel("user-settings-form").within(() => {
      cy.getBySel("user-settings-email-input")
        .clear()
        .type("conflict@example.com");
      cy.getBySel("user-settings-submit").click();
    });

    // Expect an error message from the backend
    cy.contains("Email already in use").should("be.visible");
    // Submit button should remain disabled
    cy.getBySel("user-settings-submit").should("be.disabled");
  });
});
