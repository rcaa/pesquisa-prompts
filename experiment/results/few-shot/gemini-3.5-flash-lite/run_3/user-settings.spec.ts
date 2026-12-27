/// <reference types="cypress" />

describe("User Settings", () => {
  let user: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { userName: "johndoe" }).then((u) => {
      user = u;
    });
    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");
    cy.login("johndoe", "s3cret");
  });

  it("renders user settings form with existing user profile data", () => {
    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("equal", "/user/settings");

    cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", user.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
  });

  it("validates required user settings fields and disables submit button when invalid", () => {
    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("equal", "/user/settings");

    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-firstName-input").type("John");
    cy.getBySel("user-settings-submit").should("not.be.disabled");

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("successfully updates user profile settings", () => {
    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("equal", "/user/settings");

    cy.getBySel("user-settings-firstName-input").clear().type("Jonathan");
    cy.getBySel("user-settings-lastName-input").clear().type("Doe-Updated");
    cy.getBySel("user-settings-email-input").clear().type("jonathan.doe@realworld.app");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("5551234567");

    cy.getBySel("user-settings-submit").click();

    cy.wait("@updateUser").its("status").should("equal", 204);

    cy.getBySel("sidenav-username").should("contain", "Jonathan");
  });
});
