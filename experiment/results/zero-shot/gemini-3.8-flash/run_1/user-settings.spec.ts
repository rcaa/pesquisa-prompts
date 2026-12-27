import { User } from "../../../src/models";
import { isMobile } from "../../support/utils";

describe("User Settings", function () {
  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");
    cy.route("GET", "/notifications").as("getNotifications");

    cy.database("find", "users").then((user: User) => {
      cy.loginByXstate(user.username);
    });

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-user-settings").click();
  });

  it("renders the user settings form", function () {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.location("pathname").should("include", "/user/settings");
  });

  it("should display user setting form errors", function () {
    cy.getBySel("user-settings-firstName-input").clear();
    cy.get("#user-settings-firstName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a first name");

    cy.getBySel("user-settings-lastName-input").clear();
    cy.get("#user-settings-lastName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a last name");

    cy.getBySel("user-settings-email-input").clear();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter an email address");

    cy.getBySel("user-settings-email-input").type("abc");
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid email address");

    cy.getBySel("user-settings-phoneNumber-input").clear();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a phone number");

    cy.getBySel("user-settings-phoneNumber-input").type("abc");
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Phone number is not valid");

    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates first name, last name, email and phone number", function () {
    cy.getBySel("user-settings-firstName-input").clear().type("New First Name");
    cy.getBySel("user-settings-lastName-input").clear().type("New Last Name");
    cy.getBySel("user-settings-email-input").clear().type("email@email.com");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("6155551212");

    cy.getBySel("user-settings-submit").should("not.be.disabled");
    cy.getBySel("user-settings-submit").click();

    cy.wait("@updateUser");

    cy.reload();

    cy.getBySel("user-settings-firstName-input").should("have.value", "New First Name");
    cy.getBySel("user-settings-lastName-input").should("have.value", "New Last Name");
    cy.getBySel("user-settings-email-input").should("have.value", "email@email.com");
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", "6155551212");
  });
});
