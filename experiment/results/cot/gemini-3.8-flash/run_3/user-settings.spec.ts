import { User } from "../../../src/models";
import { isMobile } from "../../support/utils";

describe("User Settings", function () {
  let currentUser: User;

  beforeEach(function () {
    cy.task("db:seed");

    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");
    cy.route("GET", "/checkAuth").as("getUserProfile");

    cy.database("find", "users").then((user: User) => {
      currentUser = user;
      cy.loginByXstate(user.username);
    });

    if (isMobile()) {
      cy.getBySel("sidenav-toggle").click();
    }

    cy.getBySel("sidenav-user-settings").click();
  });

  it("renders the user settings form", function () {
    cy.location("pathname").should("include", "/user/settings");
    cy.getBySel("user-settings-form").should("be.visible");

    cy.getBySel("user-settings-firstName-input").should("have.value", currentUser.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", currentUser.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", currentUser.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", currentUser.phoneNumber);
  });

  it("should display user setting form errors", function () {
    // First Name required validation
    cy.getBySel("user-settings-firstName-input").clear();
    cy.get("#user-settings-firstName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a first name");

    // Last Name required validation
    cy.getBySel("user-settings-lastName-input").clear();
    cy.get("#user-settings-lastName-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a last name");

    // Email required validation
    cy.getBySel("user-settings-email-input").clear();
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter an email address");

    // Email invalid format validation
    cy.getBySel("user-settings-email-input").type("invalid-email");
    cy.get("#user-settings-email-input-helper-text")
      .should("be.visible")
      .and("contain", "Must contain a valid email address");

    // Phone Number required validation
    cy.getBySel("user-settings-phoneNumber-input").clear();
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Enter a phone number");

    // Phone Number invalid format validation
    cy.getBySel("user-settings-phoneNumber-input").type("invalid-phone");
    cy.get("#user-settings-phoneNumber-input-helper-text")
      .should("be.visible")
      .and("contain", "Phone number is not valid");

    // Submit button should be disabled when errors exist
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates first name, last name, email, and phone number", function () {
    const updatedUser = {
      firstName: "Jane",
      lastName: "Doe",
      email: "jane.doe@test.com",
      phoneNumber: "6155551212",
    };

    cy.getBySel("user-settings-firstName-input").clear().type(updatedUser.firstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedUser.lastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedUser.email);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedUser.phoneNumber);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("equal", 204);

    // Verify UI displays updated values
    cy.getBySel("user-settings-firstName-input").should("have.value", updatedUser.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedUser.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedUser.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedUser.phoneNumber);

    // Verify database record was updated
    cy.database("find", "users", { id: currentUser.id }).then((user: User) => {
      expect(user.firstName).to.equal(updatedUser.firstName);
      expect(user.lastName).to.equal(updatedUser.lastName);
      expect(user.email).to.equal(updatedUser.email);
      expect(user.phoneNumber).to.equal(updatedUser.phoneNumber);
    });
  });
});
