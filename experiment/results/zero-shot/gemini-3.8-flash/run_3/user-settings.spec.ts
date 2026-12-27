import { isMobile } from "../../support/utils";
import { User } from "../../../src/models";

describe("User Settings", function () {
  let currentUser: User;

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("PATCH", "**/users/*").as("updateUser");
    cy.route("GET", "**/checkAuth").as("getUserProfile");

    cy.database("find", "users", {}).then((user: any) => {
      currentUser = user;
      cy.loginByXstate(user.username);

      if (isMobile()) {
        cy.getBySel("sidenav-toggle").click();
      }
      cy.getBySel("sidenav-user-settings").click();
    });

    cy.location("pathname").should("include", "/user/settings");
  });

  it("renders the user settings form", function () {
    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", currentUser.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", currentUser.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", currentUser.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", currentUser.phoneNumber);
    cy.getBySel("user-settings-submit").should("not.be.disabled");
  });

  it("should display user setting form errors", function () {
    // First Name validation
    cy.getBySel("user-settings-firstName-input").clear();
    cy.get("#user-settings-firstName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a first name");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Last Name validation
    cy.getBySel("user-settings-lastName-input").clear();
    cy.get("#user-settings-lastName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a last name");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Email validation
    cy.getBySel("user-settings-email-input").clear();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter an email address");
    cy.getBySel("user-settings-email-input").type("invalid-email");
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid email address");
    cy.getBySel("user-settings-submit").should("be.disabled");

    // Phone Number validation
    cy.getBySel("user-settings-phoneNumber-input").clear();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a phone number");
    cy.getBySel("user-settings-phoneNumber-input").type("abc-not-a-number");
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Phone number is not valid");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates first name, last name, email, and phone number", function () {
    const updatedValues = {
      firstName: "UpdatedFirst",
      lastName: "UpdatedLast",
      email: "updated.email@example.com",
      phoneNumber: "6155551212",
    };

    cy.getBySel("user-settings-firstName-input").clear().type(updatedValues.firstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedValues.lastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedValues.email);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedValues.phoneNumber);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("be.oneOf", [200, 204]);

    cy.getBySel("user-settings-firstName-input").should("have.value", updatedValues.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedValues.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedValues.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedValues.phoneNumber);
  });
});
