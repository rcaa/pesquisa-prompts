import { User } from "../../../src/models/user";

describe("User Settings", () => {
  let user: User;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users").then((u: User) => {
      user = u;
      cy.loginByXstate(user.username);
    });
  });

  it("should render the user settings form with pre-filled user data", () => {
    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("include", "/settings");

    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input")
      .find("input")
      .should("have.value", user.firstName);
    cy.getBySel("user-settings-lastName-input")
      .find("input")
      .should("have.value", user.lastName);
    cy.getBySel("user-settings-email-input")
      .find("input")
      .should("have.value", user.email);
    cy.getBySel("user-settings-phoneNumber-input")
      .find("input")
      .should("have.value", user.phoneNumber);
  });

  it("should display validation errors when required fields are cleared or invalid", () => {
    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("include", "/settings");

    // Clear first name
    cy.getBySel("user-settings-firstName-input")
      .find("input")
      .clear()
      .blur();
    cy.getBySel("user-settings-firstName-input").should("contain.text", "Enter a first name");

    // Enter invalid email
    cy.getBySel("user-settings-email-input")
      .find("input")
      .clear()
      .type("invalid-email")
      .blur();
    cy.getBySel("user-settings-email-input").should("contain.text", "Must contain a valid email address");

    // Ensure submit button is disabled when form is invalid
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should successfully update user profile details", () => {
    cy.server();
    cy.route("PATCH", `/users/${user.id}`).as("updateUser");

    cy.getBySel("sidenav-user-settings").click();
    cy.location("pathname").should("include", "/settings");

    const newFirstName = "UpdatedFirstName";
    const newLastName = "UpdatedLastName";
    const newEmail = "updated.email@example.com";
    const newPhoneNumber = "5551234567";

    cy.getBySel("user-settings-firstName-input").find("input").clear().type(newFirstName);
    cy.getBySel("user-settings-lastName-input").find("input").clear().type(newLastName);
    cy.getBySel("user-settings-email-input").find("input").clear().type(newEmail);
    cy.getBySel("user-settings-phoneNumber-input").find("input").clear().type(newPhoneNumber);

    cy.getBySel("user-settings-submit").click();

    cy.wait("@updateUser").then((xhr: any) => {
      expect(xhr.status).to.eq(204);
    });

    // Verify updated values persist when reloading or checking sidenav/profile
    cy.reload();
    cy.getBySel("sidenav-user-settings").click();
    cy.getBySel("user-settings-firstName-input").find("input").should("have.value", newFirstName);
    cy.getBySel("user-settings-lastName-input").find("input").should("have.value", newLastName);
    cy.getBySel("user-settings-email-input").find("input").should("have.value", newEmail);
    cy.getBySel("user-settings-phoneNumber-input").find("input").should("have.value", newPhoneNumber);
  });
});
