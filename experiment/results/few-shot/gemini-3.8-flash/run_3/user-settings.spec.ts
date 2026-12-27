/// <reference types="cypress" />

import { isMobile } from "../../support/utils";

describe("User Settings", () => {
  let currentUser: any;

  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    cy.database("find", "users").then((user: any) => {
      currentUser = user;
      cy.login(user.username, Cypress.env("defaultPassword") || "s3cret");
    });

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }
    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("include", "/user/settings");
  });

  it("renders the user settings form", () => {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", currentUser.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", currentUser.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", currentUser.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", currentUser.phoneNumber);
    cy.getBySel("user-settings-submit").should("not.be.disabled");
  });

  it("should display user setting form errors", () => {
    // First Name validation
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.get("#user-settings-firstName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a first name");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Restore valid first name
    cy.getBySel("user-settings-firstName-input").type(currentUser.firstName);

    // Last Name validation
    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.get("#user-settings-lastName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a last name");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Restore valid last name
    cy.getBySel("user-settings-lastName-input").type(currentUser.lastName);

    // Email required validation
    cy.getBySel("user-settings-email-input").clear().blur();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter an email address");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Email format validation
    cy.getBySel("user-settings-email-input").type("invalid-email").blur();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid email address");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Restore valid email
    cy.getBySel("user-settings-email-input").clear().type(currentUser.email);

    // Phone Number required validation
    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a phone number");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Phone Number format validation
    cy.getBySel("user-settings-phoneNumber-input").type("abc").blur();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Phone number is not valid");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates first name, last name, email, and phone number", () => {
    const updatedFirstName = "Jane";
    const updatedLastName = "Doe";
    const updatedEmail = "jane.doe@example.com";
    const updatedPhoneNumber = "555-555-5555";

    cy.getBySel("user-settings-firstName-input").clear().type(updatedFirstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedLastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedPhoneNumber);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("equal", 204);

    cy.reload();

    cy.getBySel("user-settings-firstName-input").should("have.value", updatedFirstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedLastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedPhoneNumber);
  });
});
