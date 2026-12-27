describe("User Settings", () => {
  let user: any;

  beforeEach(() => {
    cy.task("db:seed");
    cy.database("find", "users", { username: "edgar.johns" }).then((u) => {
      user = u;
    });
  });

  it("renders the user settings form with existing user profile information", () => {
    cy.login(user.username, "s3cret");
    cy.getBySel("nav-top-settings-link").click();
    cy.location("pathname").should("include", "/settings");

    cy.getBySel("user-settings-form").should("be.visible");
    cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", user.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
  });

  it("validates required user settings fields and shows error messages", () => {
    cy.login(user.username, "s3cret");
    cy.getBySel("nav-top-settings-link").click();
    cy.location("pathname").should("include", "/settings");

    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.getBySelLike("user-settings-firstName-input").parent().should("contain", "Enter a first name");

    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.getBySelLike("user-settings-lastName-input").parent().should("contain", "Enter a last name");

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.getBySelLike("user-settings-email-input").parent().should("contain", "Enter an email address");

    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.getBySelLike("user-settings-phoneNumber-input").parent().should("contain", "Enter a phone number");

    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("successfully updates user profile settings", () => {
    cy.login(user.username, "s3cret");
    cy.getBySel("nav-top-settings-link").click();
    cy.location("pathname").should("include", "/settings");

    cy.getBySel("user-settings-firstName-input").clear().type("UpdatedFirstName");
    cy.getBySel("user-settings-lastName-input").clear().type("UpdatedLastName");
    cy.getBySel("user-settings-email-input").clear().type("updated.email@realworld.com");
    cy.getBySel("user-settings-phoneNumber-input").clear().type("5558675309");

    cy.getBySel("user-settings-submit").click();

    cy.database("find", "users", { id: user.id }).then((updatedUser: any) => {
      expect(updatedUser.firstName).to.equal("UpdatedFirstName");
      expect(updatedUser.lastName).to.equal("UpdatedLastName");
      expect(updatedUser.email).to.equal("updated.email@realworld.com");
      expect(updatedUser.phoneNumber).to.equal("5558675309");
    });
  });
});
