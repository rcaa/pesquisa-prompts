import { User } from "../../../src/models";

describe("User Settings", function () {
  let user: User;

  beforeEach(function () {
    cy.database("seed", "users");
    cy.database("find", "users").then((u: User) => {
      user = u;
      cy.loginByXstate(user.username);
    });
  });

  it("renders user settings form with existing user data", function () {
    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("include", "/user/settings");

    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", user.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
  });

  it("validates required user settings fields and disables submit button when invalid", function () {
    cy.getBySel("sidenav-user-settings").click();

    cy.getBySel("user-settings-firstName-input").clear();
    cy.getBySel("user-settings-firstName-input").blur();
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-firstName-input").type(user.firstName);
    cy.getBySel("user-settings-submit").should("not.be.disabled");

    cy.getBySel("user-settings-email-input").clear();
    cy.getBySel("user-settings-email-input").type("invalid-email");
    cy.getBySel("user-settings-email-input").blur();
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("updates user profile settings successfully", function () {
    const updatedFirstName = "UpdatedFirstName";
    const updatedLastName = "UpdatedLastName";
    const updatedEmail = "updated.email@example.com";
    const updatedPhoneNumber = "9998887777";

    cy.getBySel("sidenav-user-settings").click();

    cy.getBySel("user-settings-firstName-input").clear().type(updatedFirstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedLastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedPhoneNumber);

    cy.getBySel("user-settings-submit").click();

    cy.reload();

    cy.getBySel("user-settings-firstName-input").should("have.value", updatedFirstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedLastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedEmail);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedPhoneNumber);
  });
});
