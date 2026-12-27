import { User } from "../../../src/models";

describe("User Settings", function () {
  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    cy.database("find", "users").then((user: User) => {
      cy.loginByXstate(user.username);
    });

    cy.visit("/user/settings");
  });

  it("renders the user settings form", function () {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("be.visible");
    cy.getBySel("user-settings-lastName-input").should("be.visible");
    cy.getBySel("user-settings-email-input").should("be.visible");
    cy.getBySel("user-settings-phoneNumber-input").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.visible");
  });

  it("should display user setting form errors", function () {
    cy.getBySel("user-settings-firstName-input").clear();
    cy.get("#user-settings-firstName-input-helper-text").should(
      "contain",
      "Enter a first name"
    );

    cy.getBySel("user-settings-lastName-input").clear();
    cy.get("#user-settings-lastName-input-helper-text").should(
      "contain",
      "Enter a last name"
    );

    cy.getBySel("user-settings-email-input").clear();
    cy.get("#user-settings-email-input-helper-text").should(
      "contain",
      "Enter an email address"
    );

    cy.getBySel("user-settings-email-input").type("abc");
    cy.get("#user-settings-email-input-helper-text").should(
      "contain",
      "Must contain a valid email address"
    );

    cy.getBySel("user-settings-phoneNumber-input").clear();
    cy.get("#user-settings-phoneNumber-input-helper-text").should(
      "contain",
      "Enter a phone number"
    );

    cy.getBySel("user-settings-phoneNumber-input").type("abc");
    cy.get("#user-settings-phoneNumber-input-helper-text").should(
      "contain",
      "Phone number is not valid"
    );

    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates first name, last name, email and phone number", function () {
    cy.getBySel("user-settings-firstName-input").clear().type("New First Name");
    cy.getBySel("user-settings-lastName-input").clear().type("New Last Name");
    cy.getBySel("user-settings-email-input").clear().type("email@email.com");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("6155551212");

    cy.getBySel("user-settings-submit").click();

    cy.wait("@updateUser").its("status").should("equal", 204);
  });
});
